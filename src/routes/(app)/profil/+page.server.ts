import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { oauthAccounts, users } from '$lib/server/db/schema';
import { logAudit } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

const updateProfileSchema = z.object({
	nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120, 'Nama maksimal 120 karakter'),
	nim: z
		.string()
		.optional()
		.transform((v) => {
			const t = v?.trim() ?? '';
			return t.length > 0 ? t : null;
		})
		.refine((v) => v === null || v.length <= 40, { message: 'NIM maksimal 40 karakter' })
});

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();

	const [[profile], linkedAccounts] = await Promise.all([
		db
			.select({
				id: users.id,
				nama: users.nama,
				email: users.email,
				role: users.role,
				nim: users.nim,
				hasPassword: users.passwordHash,
				createdAt: users.createdAt
			})
			.from(users)
			.where(eq(users.id, user.id)),
		db
			.select({ provider: oauthAccounts.provider })
			.from(oauthAccounts)
			.where(eq(oauthAccounts.userId, user.id))
	]);

	if (!profile) {
		redirect(302, '/login');
	}

	return {
		profile: {
			id: profile.id,
			nama: profile.nama,
			email: profile.email,
			role: profile.role,
			nim: profile.nim,
			hasPassword: Boolean(profile.hasPassword),
			createdAt: profile.createdAt.toISOString(),
			providers: linkedAccounts.map((a) => a.provider)
		}
	};
};

export const actions: Actions = {
	updateProfile: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: 'Sesi berakhir. Silakan login kembali.' });
		}

		const fd = await request.formData();
		const parsed = updateProfileSchema.safeParse({
			nama: fd.get('nama') ?? '',
			nim: fd.get('nim') ?? undefined
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Data profil tidak valid.' });
		}

		const d = parsed.data;
		const nextNim = locals.user.role === 'MENTOR' ? d.nim : undefined;

		try {
			await db
				.update(users)
				.set(nextNim !== undefined ? { nama: d.nama, nim: nextNim } : { nama: d.nama })
				.where(eq(users.id, locals.user.id));

			await logAudit(locals.user.id, 'update_profile', 'users', locals.user.id, {
				nama: d.nama,
				...(nextNim !== undefined ? { nim: nextNim } : {})
			});

			return { success: true, message: 'Profil berhasil diperbarui.' };
		} catch (err) {
			const code =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (code === '23505') {
				return fail(409, { error: 'NIM sudah digunakan akun lain.' });
			}
			console.error('[profil.updateProfile]', err);
			return fail(500, { error: 'Gagal memperbarui profil.' });
		}
	}
};
