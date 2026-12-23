import { createHash, randomInt } from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { passwordResetOtps, sessions, users } from '$lib/server/db/schema';
import { hashPassword, logAudit } from '$lib/server/auth';
import { isHttpsApp } from '$lib/server/env';
import { sendOtpEmail } from '$lib/server/mail';
import type { Actions, PageServerLoad } from './$types';

const MAX_OTP_ATTEMPTS = 5;
const OTP_COOKIE = 'otp_pending';

const requestSchema = z.object({
	email: z.string().trim().toLowerCase().email('Format email tidak valid')
});

const resetSchema = z.object({
	email: z.string().trim().toLowerCase().email(),
	otp: z.string().trim().length(6, 'Kode OTP harus 6 digit'),
	password: z.string().min(8, 'Password minimal 8 karakter')
});

function hashOtp(code: string): string {
	return createHash('sha256').update(code).digest('hex');
}

export const load: PageServerLoad = async ({ cookies }) => {
	const raw = cookies.get(OTP_COOKIE);
	if (!raw) {
		return { step: 'request' as const, email: '', expiresAt: 0, resendAt: 0 };
	}

	try {
		const parsed = JSON.parse(raw) as { email?: string; expiresAt?: number; resendAt?: number };
		if (parsed.email && parsed.expiresAt && parsed.expiresAt > Date.now()) {
			return {
				step: 'verify' as const,
				email: parsed.email,
				expiresAt: parsed.expiresAt,
				resendAt: parsed.resendAt ?? 0
			};
		}
	} catch {
		// ignore malformed cookie
	}

	cookies.delete(OTP_COOKIE, { path: '/lupa-password' });
	return { step: 'request' as const, email: '', expiresAt: 0, resendAt: 0 };
};

export const actions: Actions = {
	requestOtp: async ({ request, cookies }) => {
		const formData = await request.formData();
		const parsed = requestSchema.safeParse({ email: formData.get('email') });

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Email tidak valid' });
		}

		const { email } = parsed.data;
		const [user] = await db.select().from(users).where(eq(users.email, email));

		if (!user || !user.isActive) {
			return fail(400, { error: 'Email tidak terdaftar atau tidak aktif.' });
		}

		const [recentOtp] = await db
			.select({ createdAt: passwordResetOtps.createdAt })
			.from(passwordResetOtps)
			.where(
				and(
					eq(passwordResetOtps.userId, user.id),
					gt(passwordResetOtps.createdAt, new Date(Date.now() - 60_000))
				)
			)
			.limit(1);

		if (recentOtp) {
			const existingExpiresAt = Number(formData.get('expiresAt')) || 0;
			const resendAt = recentOtp.createdAt.getTime() + 60_000;
			if (existingExpiresAt > 0) {
				return fail(429, {
					step: 'verify' as const,
					email,
					expiresAt: existingExpiresAt,
					resendAt,
					error: 'Tunggu 1 menit sebelum meminta kode baru.'
				});
			}
			return fail(429, { error: 'Tunggu 1 menit sebelum meminta kode baru.' });
		}

		const otp = String(randomInt(100000, 999999));
		const expiresAt = new Date(Date.now() + 1000 * 60 * 10);

		await db.transaction(async (tx) => {
			await tx
				.update(passwordResetOtps)
				.set({ usedAt: new Date() })
				.where(and(eq(passwordResetOtps.userId, user.id), isNull(passwordResetOtps.usedAt)));

			await tx.insert(passwordResetOtps).values({
				userId: user.id,
				codeHash: hashOtp(otp),
				expiresAt
			});
		});

		try {
			await sendOtpEmail(email, otp);
		} catch (err) {
			console.error('[SMTP error]', err);
			return fail(500, { error: 'Gagal mengirim email OTP. Periksa konfigurasi SMTP.' });
		}

		const expiresAtMs = expiresAt.getTime();
		const resendAtMs = Date.now() + 60_000;
		cookies.set(
			OTP_COOKIE,
			JSON.stringify({ email, expiresAt: expiresAtMs, resendAt: resendAtMs }),
			{
				path: '/lupa-password',
				httpOnly: true,
				sameSite: 'lax',
				secure: isHttpsApp(),
				maxAge: 60 * 10
			}
		);

		return {
			step: 'verify' as const,
			email,
			expiresAt: expiresAtMs,
			resendAt: resendAtMs,
			message: 'Kode OTP 6 digit telah dikirim ke email Anda.'
		};
	},

	cancelOtp: async ({ cookies }) => {
		cookies.delete(OTP_COOKIE, { path: '/lupa-password' });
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
		const [user] = await db.select().from(users).where(eq(users.email, email));

		if (!user || !user.isActive) {
			return fail(400, {
				step: 'verify' as const,
				email,
				expiresAt: expiresAtMs,
				error: 'Kode OTP tidak valid atau kedaluwarsa'
			});
		}

		const [otpRecord] = await db
			.select()
			.from(passwordResetOtps)
			.where(
				and(
					eq(passwordResetOtps.userId, user.id),
					isNull(passwordResetOtps.usedAt),
					gt(passwordResetOtps.expiresAt, new Date())
				)
			)
			.orderBy(desc(passwordResetOtps.createdAt))
			.limit(1);

		if (!otpRecord || otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
			return fail(400, {
				step: 'verify' as const,
				email,
				expiresAt: expiresAtMs,
				error: 'Kode OTP tidak valid atau kedaluwarsa'
			});
		}

		if (otpRecord.codeHash !== hashOtp(otp)) {
			const nextAttempts = otpRecord.attempts + 1;
			await db
				.update(passwordResetOtps)
				.set({
					attempts: nextAttempts,
					usedAt: nextAttempts >= MAX_OTP_ATTEMPTS ? new Date() : null
				})
				.where(eq(passwordResetOtps.id, otpRecord.id));

			return fail(400, {
				step: 'verify' as const,
				email,
				expiresAt: expiresAtMs,
				error:
					nextAttempts >= MAX_OTP_ATTEMPTS
						? 'Terlalu banyak percobaan. Silakan minta kode OTP baru.'
						: 'Kode OTP tidak valid atau kedaluwarsa'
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
				.where(eq(passwordResetOtps.id, otpRecord.id));
			await tx.delete(sessions).where(eq(sessions.userId, user.id));
		});

		cookies.delete(OTP_COOKIE, { path: '/lupa-password' });
		await logAudit(user.id, 'reset_password', 'users', user.id, { method: 'otp' });
		redirect(302, '/login');
	}
};
