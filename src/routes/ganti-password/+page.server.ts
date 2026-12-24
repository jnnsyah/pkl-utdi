import { fail, redirect } from '@sveltejs/kit';
import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { passwordResetOtps, sessions, users } from '$lib/server/db/schema';
import { hashPassword, logAudit } from '$lib/server/auth';
import {
	clearOtpPendingCookie,
	issueOtpForUser,
	readOtpPendingCookie,
	verifyUserOtp
} from '$lib/server/otp';
import type { Actions, PageServerLoad } from './$types';

const COOKIE_PATH = '/ganti-password';

const changeSchema = z.object({
	otp: z.string().trim().length(6, 'Kode OTP harus 6 digit'),
	password: z.string().min(8, 'Password minimal 8 karakter')
});

export const load: PageServerLoad = async ({ locals, cookies }) => {
	if (!locals.user) {
		redirect(302, '/login');
	}

	const state = readOtpPendingCookie(cookies, COOKIE_PATH);
	const email = locals.user.email;

	if (state.step === 'verify' && state.email === email) {
		return {
			step: 'verify' as const,
			email,
			expiresAt: state.expiresAt,
			resendAt: state.resendAt,
			mustChangePassword: locals.user.mustChangePassword,
			homeHref: locals.user.role === 'SISWA' ? '/portal' : '/'
		};
	}

	return {
		step: 'request' as const,
		email,
		expiresAt: 0,
		resendAt: 0,
		mustChangePassword: locals.user.mustChangePassword,
		homeHref: locals.user.role === 'SISWA' ? '/portal' : '/'
	};
};

export const actions: Actions = {
	requestOtp: async ({ request, locals, cookies }) => {
		if (!locals.user) {
			redirect(302, '/login');
		}

		const formData = await request.formData();
		const existingExpiresAt = Number(formData.get('expiresAt')) || 0;
		const result = await issueOtpForUser(
			locals.user.id,
			locals.user.email,
			cookies,
			COOKIE_PATH,
			existingExpiresAt
		);

		if (!result.ok) {
			if (result.status === 429 && existingExpiresAt > 0) {
				return fail(429, {
					step: 'verify' as const,
					email: locals.user.email,
					expiresAt: existingExpiresAt,
					resendAt: result.resendAt ?? 0,
					error: result.error
				});
			}
			return fail(result.status, { error: result.error });
		}

		return {
			step: 'verify' as const,
			email: locals.user.email,
			expiresAt: result.expiresAt,
			resendAt: result.resendAt,
			message: 'Kode OTP 6 digit telah dikirim ke email Anda.'
		};
	},

	cancelOtp: async ({ locals, cookies }) => {
		if (!locals.user) {
			redirect(302, '/login');
		}
		clearOtpPendingCookie(cookies, COOKIE_PATH);
		return { step: 'request' as const, email: locals.user.email, expiresAt: 0, resendAt: 0 };
	},

	changePassword: async ({ request, locals, cookies }) => {
		if (!locals.user) {
			redirect(302, '/login');
		}

		const formData = await request.formData();
		const expiresAtMs = Number(formData.get('expiresAt')) || 0;
		const parsed = changeSchema.safeParse({
			otp: formData.get('otp'),
			password: formData.get('password')
		});

		if (!parsed.success) {
			return fail(400, {
				step: 'verify' as const,
				email: locals.user.email,
				expiresAt: expiresAtMs,
				error: parsed.error.issues[0]?.message ?? 'Input tidak valid'
			});
		}

		const verified = await verifyUserOtp(locals.user.id, parsed.data.otp);
		if (!verified.ok) {
			return fail(400, {
				step: 'verify' as const,
				email: locals.user.email,
				expiresAt: expiresAtMs,
				error: verified.error
			});
		}

		const passwordHash = await hashPassword(parsed.data.password);

		await db.transaction(async (tx) => {
			await tx
				.update(users)
				.set({ passwordHash, mustChangePassword: false })
				.where(eq(users.id, locals.user!.id));
			await tx
				.update(passwordResetOtps)
				.set({ usedAt: new Date() })
				.where(eq(passwordResetOtps.id, verified.otpRecordId));
			if (locals.session) {
				await tx
					.delete(sessions)
					.where(and(eq(sessions.userId, locals.user!.id), ne(sessions.id, locals.session.id)));
			}
		});

		clearOtpPendingCookie(cookies, COOKIE_PATH);
		await logAudit(locals.user.id, 'change_password', 'users', locals.user.id, { method: 'otp' });
		redirect(302, locals.user.role === 'SISWA' ? '/portal' : '/');
	}
};
