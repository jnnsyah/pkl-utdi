import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { passwordResetOtps, sessions, users } from '$lib/server/db/schema';
import { hashPassword, logAudit } from '$lib/server/auth';
import {
	OTP_RESEND_COOLDOWN_MS,
	OTP_TTL_MS,
	clearOtpPendingCookie,
	findActiveUserByEmail,
	issueOtpForUser,
	readOtpPendingCookie,
	setOtpPendingCookie,
	verifyUserOtp
} from '$lib/server/otp';
import type { Actions, PageServerLoad } from './$types';

const COOKIE_PATH = '/lupa-password';

const requestSchema = z.object({
	email: z.string().trim().toLowerCase().email('Format email tidak valid')
});

const resetSchema = z.object({
	email: z.string().trim().toLowerCase().email(),
	otp: z.string().trim().length(6, 'Kode OTP harus 6 digit'),
	password: z.string().min(8, 'Password minimal 8 karakter')
});

export const load: PageServerLoad = async ({ cookies }) => {
	return readOtpPendingCookie(cookies, COOKIE_PATH);
};

export const actions: Actions = {
	requestOtp: async ({ request, cookies }) => {
		const formData = await request.formData();
		const parsed = requestSchema.safeParse({ email: formData.get('email') });

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Email tidak valid' });
		}

		const { email } = parsed.data;
		const user = await findActiveUserByEmail(email);

		if (!user) {
			const expiresAt = Date.now() + OTP_TTL_MS;
			const resendAt = Date.now() + OTP_RESEND_COOLDOWN_MS;
			setOtpPendingCookie(cookies, COOKIE_PATH, email, expiresAt, resendAt);
			return {
				step: 'verify' as const,
				email,
				expiresAt,
				resendAt,
				message: 'Jika email terdaftar dan aktif, kode OTP 6 digit telah dikirim.'
			};
		}

		const existingExpiresAt = Number(formData.get('expiresAt')) || 0;
		const result = await issueOtpForUser(
			user.id,
			email,
			cookies,
			COOKIE_PATH,
			existingExpiresAt
		);

		if (!result.ok) {
			if (result.status === 429 && existingExpiresAt > 0) {
				return fail(429, {
					step: 'verify' as const,
					email,
					expiresAt: existingExpiresAt,
					resendAt: result.resendAt ?? 0,
					error: result.error
				});
			}
			return fail(result.status, { error: result.error });
		}

		return {
			step: 'verify' as const,
			email,
			expiresAt: result.expiresAt,
			resendAt: result.resendAt,
			message: 'Jika email terdaftar dan aktif, kode OTP 6 digit telah dikirim.'
		};
	},

	cancelOtp: async ({ cookies }) => {
		clearOtpPendingCookie(cookies, COOKIE_PATH);
		return { step: 'request' as const, email: '', expiresAt: 0 };
	},

	resetPassword: async ({ request, cookies }) => {
		const formData = await request.formData();
		const parsed = resetSchema.safeParse({
			email: formData.get('email'),
			otp: formData.get('otp'),
			password: formData.get('password')
		});

		const expiresAtMs = Number(formData.get('expiresAt')) || 0;

		if (!parsed.success) {
			return fail(400, {
				step: 'verify' as const,
				email: String(formData.get('email') ?? ''),
				expiresAt: expiresAtMs,
				error: parsed.error.issues[0]?.message ?? 'Input tidak valid'
			});
		}

		const { email, otp, password } = parsed.data;
		const user = await findActiveUserByEmail(email);

		if (!user) {
			return fail(400, {
				step: 'verify' as const,
				email,
				expiresAt: expiresAtMs,
				error: 'Kode OTP tidak valid atau kedaluwarsa'
			});
		}

		const verified = await verifyUserOtp(user.id, otp);
		if (!verified.ok) {
			return fail(400, {
				step: 'verify' as const,
				email,
				expiresAt: expiresAtMs,
				error: verified.error
			});
		}

		const passwordHash = await hashPassword(password);

		await db.transaction(async (tx) => {
			await tx
				.update(users)
				.set({ passwordHash, mustChangePassword: false })
				.where(eq(users.id, user.id));
			await tx
				.update(passwordResetOtps)
				.set({ usedAt: new Date() })
				.where(eq(passwordResetOtps.id, verified.otpRecordId));
			await tx.delete(sessions).where(eq(sessions.userId, user.id));
		});

		clearOtpPendingCookie(cookies, COOKIE_PATH);
		await logAudit(user.id, 'reset_password', 'users', user.id, { method: 'otp' });
		redirect(302, '/login');
	}
};
