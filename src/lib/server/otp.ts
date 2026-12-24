import { createHash, randomInt } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { passwordResetOtps, users } from '$lib/server/db/schema';
import { isHttpsApp } from '$lib/server/env';
import { sendOtpEmail } from '$lib/server/mail';

export const MAX_OTP_ATTEMPTS = 5;
export const OTP_TTL_MS = 1000 * 60 * 10;
export const OTP_RESEND_COOLDOWN_MS = 60_000;

const OTP_COOKIE = 'otp_pending';

export interface OtpCookieState {
	step: 'request' | 'verify';
	email: string;
	expiresAt: number;
	resendAt: number;
}

export function hashOtp(code: string): string {
	return createHash('sha256').update(code).digest('hex');
}

export function readOtpPendingCookie(cookies: Cookies, cookiePath: string): OtpCookieState {
	const raw = cookies.get(OTP_COOKIE);
	if (!raw) {
		return { step: 'request', email: '', expiresAt: 0, resendAt: 0 };
	}

	try {
		const parsed = JSON.parse(raw) as { email?: string; expiresAt?: number; resendAt?: number };
		if (parsed.email && parsed.expiresAt && parsed.expiresAt > Date.now()) {
			return {
				step: 'verify',
				email: parsed.email,
				expiresAt: parsed.expiresAt,
				resendAt: parsed.resendAt ?? 0
			};
		}
	} catch {
		// ignore malformed cookie
	}

	cookies.delete(OTP_COOKIE, { path: cookiePath });
	return { step: 'request', email: '', expiresAt: 0, resendAt: 0 };
}

export function setOtpPendingCookie(
	cookies: Cookies,
	cookiePath: string,
	email: string,
	expiresAt: number,
	resendAt: number
) {
	cookies.set(OTP_COOKIE, JSON.stringify({ email, expiresAt, resendAt }), {
		path: cookiePath,
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttpsApp(),
		maxAge: 60 * 10
	});
}

export function clearOtpPendingCookie(cookies: Cookies, cookiePath: string) {
	cookies.delete(OTP_COOKIE, { path: cookiePath });
}

export async function issueOtpForUser(
	userId: string,
	email: string,
	cookies: Cookies,
	cookiePath: string,
	existingExpiresAt = 0
): Promise<
	| { ok: true; expiresAt: number; resendAt: number }
	| { ok: false; status: 429 | 500; error: string; resendAt?: number; existingExpiresAt?: number }
> {
	const [recentOtp] = await db
		.select({ createdAt: passwordResetOtps.createdAt })
		.from(passwordResetOtps)
		.where(
			and(
				eq(passwordResetOtps.userId, userId),
				gt(passwordResetOtps.createdAt, new Date(Date.now() - OTP_RESEND_COOLDOWN_MS))
			)
		)
		.limit(1);

	if (recentOtp) {
		const resendAt = recentOtp.createdAt.getTime() + OTP_RESEND_COOLDOWN_MS;
		return {
			ok: false,
			status: 429,
			error: 'Tunggu 1 menit sebelum meminta kode baru.',
			resendAt,
			existingExpiresAt
		};
	}

	const otp = String(randomInt(100000, 999999));
	const expiresAt = new Date(Date.now() + OTP_TTL_MS);

	const otpId = await db.transaction(async (tx) => {
		await tx
			.update(passwordResetOtps)
			.set({ usedAt: new Date() })
			.where(and(eq(passwordResetOtps.userId, userId), isNull(passwordResetOtps.usedAt)));

		const [inserted] = await tx
			.insert(passwordResetOtps)
			.values({
				userId,
				codeHash: hashOtp(otp),
				expiresAt
			})
			.returning({ id: passwordResetOtps.id });

		return inserted.id;
	});

	try {
		await sendOtpEmail(email, otp);
	} catch (err) {
		console.error('[SMTP error]', err);
		await db.delete(passwordResetOtps).where(eq(passwordResetOtps.id, otpId));
		return {
			ok: false,
			status: 500,
			error: 'Gagal mengirim email OTP. Periksa konfigurasi SMTP.'
		};
	}

	const expiresAtMs = expiresAt.getTime();
	const resendAtMs = Date.now() + OTP_RESEND_COOLDOWN_MS;
	setOtpPendingCookie(cookies, cookiePath, email, expiresAtMs, resendAtMs);

	return { ok: true, expiresAt: expiresAtMs, resendAt: resendAtMs };
}

export async function verifyUserOtp(
	userId: string,
	otp: string
): Promise<{ ok: true; otpRecordId: string } | { ok: false; error: string }> {
	return db.transaction(async (tx) => {
		const [otpRecord] = await tx
			.select()
			.from(passwordResetOtps)
			.where(
				and(
					eq(passwordResetOtps.userId, userId),
					isNull(passwordResetOtps.usedAt),
					gt(passwordResetOtps.expiresAt, new Date())
				)
			)
			.orderBy(desc(passwordResetOtps.createdAt))
			.limit(1)
			.for('update');

		if (!otpRecord || otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
			return { ok: false, error: 'Kode OTP tidak valid atau kedaluwarsa' };
		}

		if (otpRecord.codeHash !== hashOtp(otp)) {
			const nextAttempts = otpRecord.attempts + 1;
			await tx
				.update(passwordResetOtps)
				.set({
					attempts: nextAttempts,
					usedAt: nextAttempts >= MAX_OTP_ATTEMPTS ? new Date() : null
				})
				.where(eq(passwordResetOtps.id, otpRecord.id));

			return {
				ok: false,
				error:
					nextAttempts >= MAX_OTP_ATTEMPTS
						? 'Terlalu banyak percobaan. Silakan minta kode OTP baru.'
						: 'Kode OTP tidak valid atau kedaluwarsa'
			};
		}

		return { ok: true, otpRecordId: otpRecord.id };
	});
}

export async function findActiveUserByEmail(email: string) {
	const [user] = await db.select().from(users).where(eq(users.email, email));
	if (!user || !user.isActive) return null;
	return user;
}
