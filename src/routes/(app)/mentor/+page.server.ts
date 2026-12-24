import { fail, redirect } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { sessions, users } from '$lib/server/db/schema';
import { hashPassword, logAudit } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

const optionalNim = z
	.string()
	.optional()
	.transform((v) => {
		const t = v?.trim() ?? '';
		return t.length > 0 ? t : null;
	})
	.refine((v) => v === null || v.length <= 40, { message: 'NIM maksimal 40 karakter.' });

const createUserSchema = z.object({
	nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120, 'Nama maksimal 120 karakter.'),
	email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(160),
	role: z.enum(['ADMIN', 'MENTOR'], { message: 'Role tidak valid.' }),
	nim: optionalNim,
	password: z.string().min(8, 'Password minimal 8 karakter.').max(128, 'Password maksimal 128 karakter.'),
	mustChangePassword: z.boolean()
});

const updateUserSchema = z.object({
	id: z.string().uuid('ID user tidak valid.'),
	nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120, 'Nama maksimal 120 karakter.'),
	email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(160),
	role: z.enum(['ADMIN', 'MENTOR', 'SISWA'], { message: 'Role tidak valid.' }),
	nim: optionalNim,
	isActive: z.boolean()
});

const resetPasswordSchema = z.object({
	id: z.string().uuid('ID user tidak valid.'),
	password: z.string().min(8, 'Password minimal 8 karakter.').max(128, 'Password maksimal 128 karakter.')
});

function getPgErrorCode(err: unknown): string | undefined {
	return (
		(err as { code?: string; cause?: { code?: string } })?.code ??
		(err as { cause?: { code?: string } })?.cause?.code
	);
}

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	if (user.role !== 'ADMIN') {
		redirect(302, '/');
	}

	const rows = await db
		.select({
			id: users.id,
			nama: users.nama,
			email: users.email,
			role: users.role,
			nim: users.nim,
			isActive: users.isActive,
			mustChangePassword: users.mustChangePassword,
			passwordHash: users.passwordHash,
			createdAt: users.createdAt
		})
		.from(users)
		.orderBy(asc(users.role), asc(users.nama));

	return {
		currentUserId: user.id,
		users: rows.map((r) => ({
			id: r.id,
			nama: r.nama,
			email: r.email,
			role: r.role,
			nim: r.nim,
			isActive: r.isActive,
			mustChangePassword: r.mustChangePassword,
			hasPassword: Boolean(r.passwordHash),
			createdAt: r.createdAt.toISOString()
		}))
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const parsed = createUserSchema.safeParse({
			nama: fd.get('nama') ?? '',
			email: fd.get('email') ?? '',
			role: fd.get('role') ?? 'MENTOR',
			nim: fd.get('nim') ?? undefined,
			password: fd.get('password') ?? '',
			mustChangePassword: fd.get('mustChangePassword') === 'true'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Data user tidak valid.' });
		}

		const d = parsed.data;
		const passwordHash = await hashPassword(d.password);
		const nim = d.role === 'MENTOR' ? d.nim : null;

		try {
			const [created] = await db
				.insert(users)
				.values({
					nama: d.nama,
					email: d.email,
					role: d.role,
					nim,
					passwordHash,
					isActive: true,
					mustChangePassword: d.mustChangePassword
				})
				.returning({ id: users.id });

			await logAudit(locals.user.id, 'create_user', 'users', created.id, {
				email: d.email,
				role: d.role,
				nim,
				mustChangePassword: d.mustChangePassword
			});

			return { success: true, message: `Akun ${d.role.toLowerCase()} ${d.nama} ditambahkan.` };
		} catch (err) {
			if (getPgErrorCode(err) === '23505') {
				return fail(409, { error: 'Email atau NIM sudah digunakan akun lain.' });
			}
			console.error('[mentor.create]', err);
			return fail(500, { error: 'Gagal menambahkan akun.' });
		}
	},

	update: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const parsed = updateUserSchema.safeParse({
			id: fd.get('id') ?? '',
			nama: fd.get('nama') ?? '',
			email: fd.get('email') ?? '',
			role: fd.get('role') ?? '',
			nim: fd.get('nim') ?? undefined,
			isActive: fd.get('isActive') === 'true'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Data user tidak valid.' });
		}

		const d = parsed.data;
		if (d.id === locals.user.id && !d.isActive) {
			return fail(400, { error: 'Tidak bisa menonaktifkan akun sendiri.' });
		}
		if (d.id === locals.user.id && d.role !== 'ADMIN') {
			return fail(400, { error: 'Tidak bisa mengubah role akun sendiri.' });
		}

		const [existing] = await db
			.select({ id: users.id, role: users.role })
			.from(users)
			.where(eq(users.id, d.id));

		if (!existing) {
			return fail(404, { error: 'Akun tidak ditemukan.' });
		}

		if (
			(existing.role === 'SISWA' && d.role !== 'SISWA') ||
			(existing.role !== 'SISWA' && d.role === 'SISWA')
		) {
			return fail(400, { error: 'Perubahan role ke/dari SISWA tidak didukung dari halaman ini.' });
		}

		const nim = d.role === 'MENTOR' ? d.nim : null;

		try {
			await db
				.update(users)
				.set({
					nama: d.nama,
					email: d.email,
					role: d.role,
					nim,
					isActive: d.isActive
				})
				.where(eq(users.id, d.id));

			if (!d.isActive) {
				await db.delete(sessions).where(eq(sessions.userId, d.id));
			}

			await logAudit(locals.user.id, 'update_user', 'users', d.id, {
				nama: d.nama,
				email: d.email,
				role: d.role,
				nim,
				isActive: d.isActive
			});

			return { success: true, message: `Akun ${d.nama} diperbarui.` };
		} catch (err) {
			if (getPgErrorCode(err) === '23505') {
				return fail(409, { error: 'Email atau NIM sudah digunakan akun lain.' });
			}
			console.error('[mentor.update]', err);
			return fail(500, { error: 'Gagal memperbarui akun.' });
		}
	},

	resetPassword: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const parsed = resetPasswordSchema.safeParse({
			id: fd.get('id') ?? '',
			password: fd.get('password') ?? ''
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Password tidak valid.' });
		}

		const d = parsed.data;
		const passwordHash = await hashPassword(d.password);

		try {
			const [updated] = await db
				.update(users)
				.set({ passwordHash, mustChangePassword: true })
				.where(eq(users.id, d.id))
				.returning({ id: users.id, nama: users.nama });

			if (!updated) {
				return fail(404, { error: 'Akun tidak ditemukan.' });
			}

			await db.delete(sessions).where(eq(sessions.userId, d.id));

			await logAudit(locals.user.id, 'reset_user_password', 'users', d.id, {
				nama: updated.nama
			});

			return {
				success: true,
				message: `Password ${updated.nama} direset. User wajib ganti password saat login berikutnya.`
			};
		} catch (err) {
			console.error('[mentor.resetPassword]', err);
			return fail(500, { error: 'Gagal mereset password.' });
		}
	},

	delete: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const id = String(fd.get('id') ?? '').trim();
		if (!z.string().uuid().safeParse(id).success) {
			return fail(400, { error: 'ID user tidak valid.' });
		}
		if (id === locals.user.id) {
			return fail(400, { error: 'Tidak dapat menghapus akun sendiri.' });
		}

		try {
			const [deleted] = await db
				.delete(users)
				.where(eq(users.id, id))
				.returning({ id: users.id, nama: users.nama, email: users.email, role: users.role });

			if (!deleted) {
				return fail(404, { error: 'Akun tidak ditemukan.' });
			}

			await logAudit(locals.user.id, 'delete_user', 'users', id, {
				nama: deleted.nama,
				email: deleted.email,
				role: deleted.role
			});

			return { success: true, message: `User ${deleted.nama} berhasil dihapus.` };
		} catch (err) {
			if (getPgErrorCode(err) === '23503') {
				return fail(409, {
					error: 'User tidak dapat dihapus karena masih terkait data lain (mis. catatan siswa).'
				});
			}
			console.error('[mentor.delete]', err);
			return fail(500, { error: 'Gagal menghapus user.' });
		}
	}
};
