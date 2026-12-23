import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { users } from '$lib/server/db/schema';
import { hashPassword, verifyPassword } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

const passwordSchema = z
	.object({
		currentPassword: z.string().optional(),
		password: z.string().min(8, 'Password minimal 8 karakter'),
		confirmPassword: z.string()
	})
	.refine((d) => d.password === d.confirmPassword, {
		message: 'Konfirmasi password tidak cocok',
		path: ['confirmPassword']
	});

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		redirect(302, '/login');
	}
	const [user] = await db
		.select({ passwordHash: users.passwordHash })
		.from(users)
		.where(eq(users.id, locals.user.id));

	return {
		mustChangePassword: locals.user.mustChangePassword,
		hasPassword: Boolean(user?.passwordHash)
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.user) {
			redirect(302, '/login');
		}

		const formData = await request.formData();
		const parsed = passwordSchema.safeParse({
			currentPassword: formData.get('currentPassword') || undefined,
			password: formData.get('password'),
			confirmPassword: formData.get('confirmPassword')
		});

		if (!parsed.success) {
			const firstError = parsed.error.issues[0]?.message ?? 'Input tidak valid';
			return fail(400, { error: firstError });
		}

		const [user] = await db
			.select({ passwordHash: users.passwordHash })
			.from(users)
			.where(eq(users.id, locals.user.id));

		if (!locals.user.mustChangePassword && user?.passwordHash) {
			const current = parsed.data.currentPassword ?? '';
			const valid = current ? await verifyPassword(user.passwordHash, current) : false;
			if (!valid) {
				return fail(400, { error: 'Password saat ini salah' });
			}
		}

		const passwordHash = await hashPassword(parsed.data.password);

		await db
			.update(users)
			.set({
				passwordHash,
				mustChangePassword: false
			})
			.where(eq(users.id, locals.user.id));

		redirect(302, locals.user.role === 'SISWA' ? '/portal' : '/');
	}
};
