import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { users } from '$lib/server/db/schema';
import {
	verifyPassword,
	createSession,
	setSessionCookie,
	logAudit,
	getGoogleOAuthClient
} from '$lib/server/auth';
import { RateLimiter } from '$lib/server/rate-limit';
import type { Actions, PageServerLoad } from './$types';

const loginLimiter = new RateLimiter(10, 15 * 60 * 1000);

const loginSchema = z.object({
	email: z.string().trim().toLowerCase().email(),
	password: z.string().min(1)
});

export const load: PageServerLoad = async ({ locals, cookies, url }) => {
	if (locals.user) {
		redirect(302, locals.user.role === 'SISWA' ? '/portal' : '/');
	}
	const oauthError = cookies.get('oauth_error') ?? null;
	if (oauthError) {
		cookies.delete('oauth_error', { path: '/login' });
	}
	const rawEmail = url.searchParams.get('email')?.trim() ?? '';
	const prefillEmail = z.string().email().safeParse(rawEmail).success ? rawEmail : '';
	return {
		googleEnabled: Boolean(getGoogleOAuthClient()),
		oauthError,
		prefillEmail
	};
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const formData = await request.formData();
		const parsed = loginSchema.safeParse({
			email: formData.get('email'),
			password: formData.get('password')
		});

		if (!parsed.success) {
			return fail(400, { error: 'Email atau password salah.' });
		}

		const { email, password } = parsed.data;
		const ipKey = `ip:${getClientAddress()}`;
		const emailKey = `email:${email}`;

		if (loginLimiter.isLimited(ipKey) || loginLimiter.isLimited(emailKey)) {
			return fail(429, {
				error: 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.'
			});
		}

		const [user] = await db.select().from(users).where(eq(users.email, email));

		if (!user || !user.isActive) {
			loginLimiter.recordFailure(ipKey);
			loginLimiter.recordFailure(emailKey);
			return fail(400, { error: 'Email atau password salah.' });
		}

		if (!user.passwordHash) {
			return fail(400, { error: 'Akun ini menggunakan login Google.' });
		}

		const valid = await verifyPassword(user.passwordHash, password);
		if (!valid) {
			loginLimiter.recordFailure(ipKey);
			loginLimiter.recordFailure(emailKey);
			return fail(400, { error: 'Email atau password salah.' });
		}

		loginLimiter.reset(emailKey);
		const { token, expiresAt } = await createSession(user.id);
		setSessionCookie(cookies, token, expiresAt);
		await logAudit(user.id, 'login', 'users', user.id, { method: 'password' });

		if (user.mustChangePassword) {
			redirect(302, '/ganti-password');
		}

		redirect(302, user.role === 'SISWA' ? '/portal' : '/');
	}
};
