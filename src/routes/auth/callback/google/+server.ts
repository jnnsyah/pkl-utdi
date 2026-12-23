import { redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { oauthAccounts, users } from '$lib/server/db/schema';
import {
	createSession,
	getGoogleOAuthClient,
	logAudit,
	setSessionCookie
} from '$lib/server/auth';
import type { RequestHandler } from './$types';

interface GoogleUserInfo {
	sub: string;
	email?: string;
	email_verified?: boolean;
}

function failOAuth(cookies: Parameters<RequestHandler>[0]['cookies'], message: string): never {
	cookies.set('oauth_error', message, {
		path: '/login',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: 60
	});
	redirect(302, '/login');
}

export const GET: RequestHandler = async ({ url, cookies }) => {
	const google = getGoogleOAuthClient();
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const storedState = cookies.get('oauth_state');
	const codeVerifier = cookies.get('oauth_code_verifier');

	cookies.delete('oauth_state', { path: '/' });
	cookies.delete('oauth_code_verifier', { path: '/' });

	if (!google || !code || !state || !storedState || !codeVerifier || state !== storedState) {
		failOAuth(cookies, 'Gagal masuk dengan Google. Silakan coba lagi.');
	}

	let userInfo: GoogleUserInfo | null = null;
	try {
		const tokens = await google.validateAuthorizationCode(code, codeVerifier);
		const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
			headers: { Authorization: `Bearer ${tokens.accessToken()}` }
		});
		if (res.ok) {
			userInfo = (await res.json()) as GoogleUserInfo;
		}
	} catch (err) {
		console.error('[Google OAuth callback error]', err);
	}

	if (!userInfo || !userInfo.email || userInfo.email_verified !== true) {
		failOAuth(cookies, 'Gagal masuk dengan Google. Silakan coba lagi.');
	}

	const normalizedEmail = userInfo.email.trim().toLowerCase();
	const [user] = await db.select().from(users).where(eq(users.email, normalizedEmail));

	// Strict allowlist: user must already exist and be active
	if (!user || !user.isActive) {
		failOAuth(cookies, 'Akun tidak terdaftar atau tidak aktif.');
	}

	await db
		.insert(oauthAccounts)
		.values({
			provider: 'google',
			providerUserId: userInfo.sub,
			userId: user.id
		})
		.onConflictDoNothing();

	const { token, expiresAt } = await createSession(user.id);
	setSessionCookie(cookies, token, expiresAt);
	await logAudit(user.id, 'login', 'users', user.id, { method: 'google_oauth' });

	redirect(302, user.role === 'SISWA' ? '/portal' : '/');
};
