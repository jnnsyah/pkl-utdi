import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user) {
		redirect(302, '/login');
	}
	if (locals.user.role === 'SISWA') {
		redirect(302, '/portal');
	}

	return {
		user: {
			id: locals.user.id,
			nama: locals.user.nama,
			email: locals.user.email,
			role: locals.user.role
		}
	};
};
