import { redirect, type RequestEvent } from '@sveltejs/kit';
import { validateSessionToken, deleteSessionCookie } from '$lib/server/auth';

export const handle = async ({
	event,
	resolve
}: {
	event: RequestEvent;
	resolve: (event: RequestEvent) => Promise<Response>;
}) => {
	const token = event.cookies.get('pkl_session');

	if (!token) {
		event.locals.user = null;
		event.locals.session = null;
	} else {
		const { session, user } = await validateSessionToken(token);
		if (!session || !user) {
			deleteSessionCookie(event.cookies);
		}
		event.locals.session = session;
		event.locals.user = user;
	}

	const path = event.url.pathname;

	if (
		event.locals.user?.mustChangePassword &&
		path !== '/ganti-password' &&
		path !== '/logout' &&
		!path.startsWith('/auth/')
	) {
		redirect(302, '/ganti-password');
	}

	return resolve(event);
};
