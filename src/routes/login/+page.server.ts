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
import type { Actions, PageServerLoad } from './$types';

const loginSchema = z.object({
	email: z.string().trim().toLowerCase().email(),
	password: z.string().min(1)
});

export const load: PageServerLoad = async ({ locals, cookies }) => {
	if (locals.user) {
		redirect(302, locals.user.role === 'SISWA' ? '/portal' : '/');
	}
	const oauthError = cookies.get('oauth_error') ?? null;
	if (oauthError) {
		cookies.delete('oauth_error', { path: '/login' });
	}
	return {
		googleEnabled: Boolean(getGoogleOAuthClient()),
		oauthError
	};
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const formData = await request.formData();
		const parsed = loginSchema.safeParse({
			email: formData.get('email'),
			password: formData.get('password')
		});

		if (!parsed.success) {
			return fail(400, { error: 'Email atau password salah.' });
		}

		const { email, password } = parsed.data;
		const [user] = await db.select().from(users).where(eq(users.email, email));

		if (!user || !user.isActive) {
			return fail(400, { error: 'Akun tidak terdaftar atau tidak aktif.' });
		}

		if (!user.passwordHash) {
			return fail(400, { error: 'Akun ini menggunakan login Google.' });
		}

		const valid = await verifyPassword(user.passwordHash, password);
		if (!valid) {
			return fail(400, { error: 'Email atau password salah.' });
		}

		const { token, expiresAt } = await createSession(user.id);
		setSessionCookie(cookies, token, expiresAt);
		await logAudit(user.id, 'login', 'users', user.id, { method: 'password' });

		if (user.mustChangePassword) {
			redirect(302, '/ganti-password');
		}

		redirect(302, user.role === 'SISWA' ? '/portal' : '/');
	}
};
