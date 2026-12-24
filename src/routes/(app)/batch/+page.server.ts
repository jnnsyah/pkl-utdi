import { fail, redirect } from '@sveltejs/kit';
import { and, asc, desc, eq, gt, gte, inArray, lt, lte, ne, notInArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { pklPlacements, schools, schoolBatches, studentProfiles, users } from '$lib/server/db/schema';
import { logAudit } from '$lib/server/auth';
import { deriveBatchStatus, formatBatchLabel, todayWibIso, type BatchStatus } from '$lib/batch';
import type { Actions, PageServerLoad } from './$types';

const BATCH_STATUSES = ['Terjadwal', 'Berjalan', 'Selesai', 'Batal'] as const;

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid');

const optionalText = z
	.string()
	.optional()
	.transform((v) => {
		const t = v?.trim() ?? '';
		return t.length > 0 ? t : null;
	});

const createBatchSchema = z
	.object({
		schoolId: optionalText,
		schoolNpsn: optionalText,
		schoolNama: z.string().trim().min(2, 'Pilih atau isi nama sekolah SMK').max(150),
		schoolKota: optionalText,
		tglMulai: dateStr,
		tglSelesai: dateStr
	})
	.refine((d) => d.tglSelesai >= d.tglMulai, {
		message: 'Tanggal selesai tidak boleh sebelum tanggal mulai'
	});

const updateBatchSchema = z
	.object({
		id: z.string().uuid(),
		tglMulai: dateStr,
		tglSelesai: dateStr
	})
	.refine((d) => d.tglSelesai >= d.tglMulai, {
		message: 'Tanggal selesai tidak boleh sebelum tanggal mulai'
	});

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const isAdmin = user.role === 'ADMIN';

	const rawStatus = url.searchParams.get('status') ?? 'Berjalan';
	const activeStatus: BatchStatus = isAdmin
		? BATCH_STATUSES.includes(rawStatus as BatchStatus)
			? (rawStatus as BatchStatus)
			: 'Berjalan'
		: 'Berjalan';

	const yearParam = url.searchParams.get('year')?.trim() ?? '';
	const activeYear = /^\d{4}$/.test(yearParam) ? yearParam : '';
	const schoolParam = url.searchParams.get('school')?.trim() ?? '';

	const todayIso = todayWibIso();
	const statusCondition = (st: BatchStatus) => {
		if (st === 'Batal') return eq(schoolBatches.status, 'Batal');
		if (st === 'Terjadwal') {
			return and(
				notInArray(schoolBatches.status, ['Batal', 'Selesai']),
				gt(schoolBatches.tglMulai, todayIso)
			);
		}
		if (st === 'Selesai') {
			return or(
				eq(schoolBatches.status, 'Selesai'),
				and(ne(schoolBatches.status, 'Batal'), lt(schoolBatches.tglSelesai, todayIso))
			);
		}
		return and(
			notInArray(schoolBatches.status, ['Batal', 'Selesai']),
			lte(schoolBatches.tglMulai, todayIso),
			gte(schoolBatches.tglSelesai, todayIso)
		);
	};

	const conditions = [statusCondition(activeStatus)!];
	if (activeYear) {
		conditions.push(lte(schoolBatches.tglMulai, `${activeYear}-12-31`));
		conditions.push(gte(schoolBatches.tglSelesai, `${activeYear}-01-01`));
	}
	if (schoolParam) {
		conditions.push(eq(schoolBatches.schoolId, schoolParam));
	}

	const [rawBatches, schoolOptions, statusCountRows, yearRows] = await Promise.all([
		db
			.select({
				id: schoolBatches.id,
				schoolId: schools.id,
				schoolNama: schools.nama,
				schoolKota: schools.kota,
				tglMulai: schoolBatches.tglMulai,
				tglSelesai: schoolBatches.tglSelesai,
				catatanLabel: schoolBatches.catatanLabel,
				status: schoolBatches.status,
				studentCount: sql<number>`count(${pklPlacements.id})::int`
			})
			.from(schoolBatches)
			.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
			.leftJoin(pklPlacements, eq(pklPlacements.batchId, schoolBatches.id))
			.where(and(...conditions))
			.groupBy(schoolBatches.id, schools.id)
			.orderBy(desc(schoolBatches.tglMulai), asc(schools.nama)),
		db.select({ id: schools.id, nama: schools.nama }).from(schools).orderBy(asc(schools.nama)),
		isAdmin
			? db
					.select({
						Berjalan: sql<number>`count(*) filter (where ${schoolBatches.status} not in ('Batal', 'Selesai') and ${schoolBatches.tglMulai} <= ${todayIso} and ${schoolBatches.tglSelesai} >= ${todayIso})::int`,
						Terjadwal: sql<number>`count(*) filter (where ${schoolBatches.status} not in ('Batal', 'Selesai') and ${schoolBatches.tglMulai} > ${todayIso})::int`,
						Selesai: sql<number>`count(*) filter (where ${schoolBatches.status} = 'Selesai' or (${schoolBatches.status} <> 'Batal' and ${schoolBatches.tglSelesai} < ${todayIso}))::int`,
						Batal: sql<number>`count(*) filter (where ${schoolBatches.status} = 'Batal')::int`
					})
					.from(schoolBatches)
			: Promise.resolve([]),
		db
			.selectDistinct({
				year: sql<string>`generate_series(extract(year from ${schoolBatches.tglMulai})::int, extract(year from ${schoolBatches.tglSelesai})::int)::text`
			})
			.from(schoolBatches)
			.orderBy(sql`1 desc`)
	]);

	const statusCounts: Record<BatchStatus, number> = statusCountRows[0] ?? {
		Berjalan: 0,
		Terjadwal: 0,
		Selesai: 0,
		Batal: 0
	};

	const yearOptions = yearRows.map((r) => r.year);

	return {
		isAdmin,
		activeStatus,
		activeYear,
		activeSchool: schoolParam,
		yearOptions,
		schoolOptions,
		statusCounts,
		batches: rawBatches.map((b) => ({
			...b,
			status: deriveBatchStatus(b.tglMulai, b.tglSelesai, b.status, todayIso),
			label: formatBatchLabel(b.tglMulai, b.catatanLabel)
		}))
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const parsed = createBatchSchema.safeParse({
			schoolId: fd.get('schoolId') ?? undefined,
			schoolNpsn: fd.get('schoolNpsn') ?? undefined,
			schoolNama: fd.get('schoolNama') ?? '',
			schoolKota: fd.get('schoolKota') ?? undefined,
			tglMulai: fd.get('tglMulai') ?? '',
			tglSelesai: fd.get('tglSelesai') ?? ''
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Data batch tidak valid.' });
		}

		const d = parsed.data;
		let createdId = '';
		try {
			createdId = await db.transaction(async (tx) => {
				let resolvedSchoolId = d.schoolId;

				if (!resolvedSchoolId) {
					if (d.schoolNpsn) {
						await tx
							.insert(schools)
							.values({ npsn: d.schoolNpsn, nama: d.schoolNama, kota: d.schoolKota })
							.onConflictDoNothing({ target: schools.npsn });

						const [existing] = await tx
							.select({ id: schools.id })
							.from(schools)
							.where(eq(schools.npsn, d.schoolNpsn));
						resolvedSchoolId = existing.id;
					} else {
						const [inserted] = await tx
							.insert(schools)
							.values({ npsn: null, nama: d.schoolNama, kota: d.schoolKota })
							.returning({ id: schools.id });
						resolvedSchoolId = inserted.id;
					}
				}

				const [batch] = await tx
					.insert(schoolBatches)
					.values({
						schoolId: resolvedSchoolId,
						tglMulai: d.tglMulai,
						tglSelesai: d.tglSelesai,
						status: deriveBatchStatus(d.tglMulai, d.tglSelesai)
					})
					.returning({ id: schoolBatches.id });

				return batch.id;
			});

			await logAudit(locals.user.id, 'create_batch', 'school_batches', createdId, {
				schoolNama: d.schoolNama,
				tglMulai: d.tglMulai,
				tglSelesai: d.tglSelesai
			});
		} catch (err) {
			console.error('[batch.create]', err);
			return fail(500, { error: 'Gagal membuat batch.' });
		}

		redirect(302, `/batch/${createdId}`);
	},

	update: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const parsed = updateBatchSchema.safeParse({
			id: fd.get('id') ?? '',
			tglMulai: fd.get('tglMulai') ?? '',
			tglSelesai: fd.get('tglSelesai') ?? ''
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Data batch tidak valid.' });
		}

		const d = parsed.data;
		try {
			const [existing] = await db
				.select({ status: schoolBatches.status })
				.from(schoolBatches)
				.where(eq(schoolBatches.id, d.id));

			if (!existing) {
				return fail(404, { error: 'Batch tidak ditemukan.' });
			}

			const nextStatus = deriveBatchStatus(d.tglMulai, d.tglSelesai, existing.status);

			await db
				.update(schoolBatches)
				.set({ tglMulai: d.tglMulai, tglSelesai: d.tglSelesai, status: nextStatus })
				.where(eq(schoolBatches.id, d.id));

			await logAudit(
				locals.user.id,
				existing.status !== nextStatus ? 'status_change' : 'update_batch',
				'school_batches',
				d.id,
				{ from: existing.status, to: nextStatus }
			);
			return { success: true, message: 'Batch berhasil diperbarui.' };
		} catch (err) {
			console.error('[batch.update]', err);
			return fail(500, { error: 'Gagal memperbarui batch.' });
		}
	},

	delete: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const id = String(fd.get('id') ?? '').trim();
		if (!z.string().uuid().safeParse(id).success) {
			return fail(400, { error: 'ID batch tidak valid.' });
		}

		try {
			const deleted = await db.transaction(async (tx) => {
				const batchStudents = await tx
					.select({
						studentId: studentProfiles.id,
						userId: studentProfiles.userId
					})
					.from(pklPlacements)
					.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
					.where(eq(pklPlacements.batchId, id));

				await tx.delete(pklPlacements).where(eq(pklPlacements.batchId, id));
				const [row] = await tx
					.delete(schoolBatches)
					.where(eq(schoolBatches.id, id))
					.returning({ id: schoolBatches.id, schoolId: schoolBatches.schoolId });

				if (!row) return null;

				let deletedUsersCount = 0;
				const studentIds = [...new Set(batchStudents.map((s) => s.studentId))];
				if (studentIds.length > 0) {
					const remaining = await tx
						.select({ studentId: pklPlacements.studentId })
						.from(pklPlacements)
						.where(inArray(pklPlacements.studentId, studentIds));
					const keepSet = new Set(remaining.map((r) => r.studentId));
					const orphanUserIds = [
						...new Set(
							batchStudents
								.filter((s) => !keepSet.has(s.studentId))
								.map((s) => s.userId)
						)
					];
					if (orphanUserIds.length > 0) {
						const removedUsers = await tx
							.delete(users)
							.where(and(inArray(users.id, orphanUserIds), eq(users.role, 'SISWA')))
							.returning({ id: users.id });
						deletedUsersCount = removedUsers.length;
					}
				}

				return { ...row, deletedUsersCount };
			});

			if (!deleted) {
				return fail(404, { error: 'Batch tidak ditemukan.' });
			}

			await logAudit(locals.user.id, 'delete_batch', 'school_batches', id, {
				schoolId: deleted.schoolId,
				deletedUsersCount: deleted.deletedUsersCount
			});
			return { success: true, message: 'Batch berhasil dihapus.' };
		} catch (err) {
			console.error('[batch.delete]', err);
			return fail(500, { error: 'Gagal menghapus batch.' });
		}
	}
};
