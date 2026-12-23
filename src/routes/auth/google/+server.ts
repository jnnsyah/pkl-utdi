import { redirect } from '@sveltejs/kit';
import { generateCodeVerifier, generateState } from 'arctic';
import { getGoogleOAuthClient } from '$lib/server/auth';
import { isHttpsApp } from '$lib/server/env';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies }) => {
	const google = getGoogleOAuthClient();
	if (!google) {
		cookies.set('oauth_error', 'Gagal masuk dengan Google. Silakan coba lagi.', {
			path: '/login',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 60
		});
		redirect(302, '/login');
	}

	const state = generateState();
	const codeVerifier = generateCodeVerifier();
	const url = google.createAuthorizationURL(state, codeVerifier, ['openid', 'email', 'profile']);
	url.searchParams.set('prompt', 'select_account');

	cookies.set('oauth_state', state, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttpsApp(),
		maxAge: 60 * 10
	});

	cookies.set('oauth_code_verifier', codeVerifier, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttpsApp(),
		maxAge: 60 * 10
	});

	redirect(302, url.toString(), { external: true });
};
