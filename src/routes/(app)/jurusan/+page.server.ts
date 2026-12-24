import { fail, redirect } from '@sveltejs/kit';
import { asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { majors, studentProfiles } from '$lib/server/db/schema';
import { logAudit } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

const majorSchema = z.object({
	kode: z
		.string()
		.trim()
		.min(2, 'Kode minimal 2 karakter')
		.max(20, 'Kode maksimal 20 karakter')
		.transform((v) => v.toUpperCase()),
	nama: z.string().trim().min(2, 'Nama jurusan minimal 2 karakter').max(120)
});

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	if (user.role !== 'ADMIN') {
		redirect(302, '/');
	}

	const rows = await db
		.select({
			id: majors.id,
			kode: majors.kode,
			nama: majors.nama,
			isActive: majors.isActive,
			studentCount: sql<number>`count(${studentProfiles.id})::int`
		})
		.from(majors)
		.leftJoin(studentProfiles, eq(studentProfiles.majorId, majors.id))
		.groupBy(majors.id)
		.orderBy(asc(majors.kode));

	return {
		majors: rows
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const parsed = majorSchema.safeParse({
			kode: fd.get('kode') ?? '',
			nama: fd.get('nama') ?? ''
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Data jurusan tidak valid.' });
		}

		const d = parsed.data;
		try {
			const [created] = await db
				.insert(majors)
				.values({ kode: d.kode, nama: d.nama, isActive: true })
				.returning({ id: majors.id });

			await logAudit(locals.user.id, 'create_major', 'majors', created.id, {
				kode: d.kode,
				nama: d.nama
			});
			return { success: true, message: `Jurusan ${d.kode} ditambahkan.` };
		} catch (err) {
			const code =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (code === '23505') {
				return fail(409, { error: `Kode jurusan ${d.kode} sudah ada.` });
			}
			console.error('[jurusan.create]', err);
			return fail(500, { error: 'Gagal menambahkan jurusan.' });
		}
	},

	update: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const id = String(fd.get('id') ?? '').trim();
		if (!z.string().uuid().safeParse(id).success) {
			return fail(400, { error: 'ID jurusan tidak valid.' });
		}

		const parsed = majorSchema.safeParse({
			kode: fd.get('kode') ?? '',
			nama: fd.get('nama') ?? ''
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Data jurusan tidak valid.' });
		}

		const isActive = fd.get('isActive') === 'true';
		const d = parsed.data;

		try {
			const [updated] = await db
				.update(majors)
				.set({ kode: d.kode, nama: d.nama, isActive })
				.where(eq(majors.id, id))
				.returning({ id: majors.id });

			if (!updated) {
				return fail(404, { error: 'Jurusan tidak ditemukan.' });
			}

			await logAudit(locals.user.id, 'update_major', 'majors', id, {
				kode: d.kode,
				nama: d.nama,
				isActive
			});
			return { success: true, message: `Jurusan ${d.kode} diperbarui.` };
		} catch (err) {
			const code =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (code === '23505') {
				return fail(409, { error: `Kode jurusan ${d.kode} sudah dipakai.` });
			}
			console.error('[jurusan.update]', err);
			return fail(500, { error: 'Gagal memperbarui jurusan.' });
		}
	},

	delete: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const id = String(fd.get('id') ?? '').trim();
		if (!z.string().uuid().safeParse(id).success) {
			return fail(400, { error: 'ID jurusan tidak valid.' });
		}

		const [used] = await db
			.select({ count: sql<number>`count(*)::int` })
			.from(studentProfiles)
			.where(eq(studentProfiles.majorId, id));

		if ((used?.count ?? 0) > 0) {
			return fail(409, {
				error: 'Jurusan masih dipakai siswa. Nonaktifkan saja jika tidak ingin tampil di pilihan.'
			});
		}

		try {
			const [deleted] = await db
				.delete(majors)
				.where(eq(majors.id, id))
				.returning({ id: majors.id, kode: majors.kode });

			if (!deleted) {
				return fail(404, { error: 'Jurusan tidak ditemukan.' });
			}

			await logAudit(locals.user.id, 'delete_major', 'majors', id, { kode: deleted.kode });
			return { success: true, message: `Jurusan ${deleted.kode} dihapus.` };
		} catch (err) {
			console.error('[jurusan.delete]', err);
			return fail(500, { error: 'Gagal menghapus jurusan.' });
		}
	}
};
