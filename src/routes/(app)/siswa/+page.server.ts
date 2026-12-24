import { fail } from '@sveltejs/kit';
import { and, asc, desc, eq, gte, lte, notInArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import {
	majors,
	pklPlacements,
	schools,
	schoolBatches,
	studentProfiles,
	users
} from '$lib/server/db/schema';
import { logAudit } from '$lib/server/auth';
import { formatBatchLabel, todayWibIso } from '$lib/batch';
import { JENIS_KELAMIN_OPTIONS, normalizeJenisKelamin, type JenisKelamin } from '$lib/student';
import type { Actions, PageServerLoad } from './$types';

const PLACEMENT_STATUSES = ['Aktif', 'Selesai', 'Ditarik', 'Batal'] as const;
const KELAS_OPTIONS = ['X', 'XI', 'XII', 'XIII'] as const;

const updateStudentSchema = z.object({
	placementId: z.string().uuid(),
	studentId: z.string().uuid(),
	userId: z.string().uuid(),
	nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(150),
	nisn: z
		.string()
		.trim()
		.optional()
		.transform((v) => (v && v.length > 0 ? v : null))
		.refine((v) => v === null || /^\d{10}$/.test(v), {
			message: 'NISN harus 10 digit angka'
		}),
	kelas: z
		.string()
		.trim()
		.optional()
		.transform((v) => (v && v.length > 0 ? v.toUpperCase() : null))
		.refine((v) => v === null || (KELAS_OPTIONS as readonly string[]).includes(v), {
			message: 'Kelas harus X, XI, XII, atau XIII'
		}),
	jurusan: z
		.string()
		.trim()
		.optional()
		.transform((v) => (v && v.length > 0 ? v.toUpperCase() : null)),
	jenisKelamin: z
		.string()
		.optional()
		.transform((v) => normalizeJenisKelamin(v))
		.refine((v) => v !== undefined, {
			message: 'Jenis kelamin harus Laki-laki (L) atau Perempuan (P)'
		}),
	status: z.enum(PLACEMENT_STATUSES)
});

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const isAdmin = user.role === 'ADMIN';

	const q = url.searchParams.get('q')?.trim() ?? '';
	const schoolParam = url.searchParams.get('school')?.trim() ?? '';
	const jurusanParam = url.searchParams.get('jurusan')?.trim().toUpperCase() ?? '';
	const rawJenisKelamin = url.searchParams.get('jenis_kelamin')?.trim() ?? '';
	const activeJenisKelamin: JenisKelamin | '' = (
		JENIS_KELAMIN_OPTIONS as readonly string[]
	).includes(rawJenisKelamin)
		? (rawJenisKelamin as JenisKelamin)
		: '';
	const rawStatus = url.searchParams.get('status')?.trim() ?? '';
	const activeStatus = PLACEMENT_STATUSES.includes(
		rawStatus as (typeof PLACEMENT_STATUSES)[number]
	)
		? (rawStatus as (typeof PLACEMENT_STATUSES)[number])
		: '';

	const todayIso = todayWibIso();
	const conditions = [];

	if (!isAdmin) {
		conditions.push(
			and(
				notInArray(schoolBatches.status, ['Batal', 'Selesai']),
				lte(schoolBatches.tglMulai, todayIso),
				gte(schoolBatches.tglSelesai, todayIso)
			)
		);
	}

	if (schoolParam) {
		conditions.push(eq(studentProfiles.sekolahId, schoolParam));
	}

	if (jurusanParam) {
		conditions.push(eq(majors.kode, jurusanParam));
	}

	if (activeJenisKelamin) {
		conditions.push(eq(studentProfiles.jenisKelamin, activeJenisKelamin));
	}

	if (activeStatus) {
		conditions.push(eq(pklPlacements.status, activeStatus));
	}

	const visibleScope = isAdmin
		? undefined
		: and(
				notInArray(schoolBatches.status, ['Batal', 'Selesai']),
				lte(schoolBatches.tglMulai, todayIso),
				gte(schoolBatches.tglSelesai, todayIso)
			);

	const [rows, schoolOptions, majorOptions, statusRows] = await Promise.all([
		db
			.select({
				placementId: pklPlacements.id,
				studentId: studentProfiles.id,
				userId: users.id,
				batchId: schoolBatches.id,
				batchTglMulai: schoolBatches.tglMulai,
				batchTglSelesai: schoolBatches.tglSelesai,
				batchCatatanLabel: schoolBatches.catatanLabel,
				schoolId: schools.id,
				schoolNama: schools.nama,
				nama: users.nama,
				email: users.email,
				nisn: studentProfiles.nisn,
				kelas: studentProfiles.kelas,
				jenisKelamin: studentProfiles.jenisKelamin,
				jurusanKode: majors.kode,
				status: pklPlacements.status,
				isAnonymized: pklPlacements.isAnonymized
			})
			.from(pklPlacements)
			.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
			.innerJoin(users, eq(studentProfiles.userId, users.id))
			.innerJoin(schools, eq(studentProfiles.sekolahId, schools.id))
			.innerJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
			.leftJoin(majors, eq(studentProfiles.majorId, majors.id))
			.where(conditions.length > 0 ? and(...conditions) : undefined)
			.orderBy(desc(schoolBatches.tglMulai), asc(users.nama)),
		db
			.selectDistinct({ id: schools.id, nama: schools.nama })
			.from(pklPlacements)
			.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
			.innerJoin(schools, eq(studentProfiles.sekolahId, schools.id))
			.innerJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
			.where(visibleScope)
			.orderBy(asc(schools.nama)),
		db
			.selectDistinct({ id: majors.id, kode: majors.kode, nama: majors.nama })
			.from(pklPlacements)
			.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
			.innerJoin(majors, eq(studentProfiles.majorId, majors.id))
			.innerJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
			.where(visibleScope)
			.orderBy(asc(majors.kode)),
		db
			.selectDistinct({ status: pklPlacements.status })
			.from(pklPlacements)
			.innerJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
			.where(visibleScope)
	]);

	const statusOptions = PLACEMENT_STATUSES.filter((st) =>
		statusRows.some((r) => r.status === st)
	);

	const majorFormOptions = isAdmin
		? await db
				.select({ id: majors.id, kode: majors.kode, nama: majors.nama })
				.from(majors)
				.where(eq(majors.isActive, true))
				.orderBy(asc(majors.kode))
		: [];

	return {
		isAdmin,
		activeQ: q,
		activeSchool: schoolParam,
		activeJurusan: jurusanParam,
		activeJenisKelamin,
		activeStatus,
		schoolOptions,
		majorOptions,
		majorFormOptions,
		statusOptions,
		students: rows.map((r) => ({
			...r,
			batchLabel: formatBatchLabel(r.batchTglMulai, r.batchCatatanLabel)
		}))
	};
};

export const actions: Actions = {
	update: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}

		const fd = await request.formData();
		const parsed = updateStudentSchema.safeParse({
			placementId: fd.get('placementId') ?? '',
			studentId: fd.get('studentId') ?? '',
			userId: fd.get('userId') ?? '',
			nama: fd.get('nama') ?? '',
			nisn: fd.get('nisn') ?? undefined,
			kelas: fd.get('kelas') ?? undefined,
			jurusan: fd.get('jurusan') ?? undefined,
			jenisKelamin: fd.get('jenisKelamin')?.toString() ?? undefined,
			status: fd.get('status') ?? 'Aktif'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Data siswa tidak valid.' });
		}

		const d = parsed.data;
		const [placement] = await db
			.select({ isAnonymized: pklPlacements.isAnonymized })
			.from(pklPlacements)
			.where(eq(pklPlacements.id, d.placementId));

		if (!placement) {
			return fail(404, { error: 'Data penempatan tidak ditemukan.' });
		}
		if (placement.isAnonymized) {
			return fail(400, { error: 'Data alumni yang sudah dianonimkan tidak dapat diubah.' });
		}

		let majorId: string | null = null;
		if (d.jurusan) {
			const [m] = await db
				.select({ id: majors.id })
				.from(majors)
				.where(eq(majors.kode, d.jurusan));
			if (!m) {
				return fail(400, { error: `Jurusan ${d.jurusan} tidak ada di master data.` });
			}
			majorId = m.id;
		}

		try {
			await db.transaction(async (tx) => {
				await tx.update(users).set({ nama: d.nama }).where(eq(users.id, d.userId));
				await tx
					.update(studentProfiles)
					.set({ nisn: d.nisn, kelas: d.kelas, jenisKelamin: d.jenisKelamin, majorId })
					.where(eq(studentProfiles.id, d.studentId));
				await tx
					.update(pklPlacements)
					.set({ status: d.status })
					.where(eq(pklPlacements.id, d.placementId));
			});

			await logAudit(locals.user.id, 'update_student', 'student_profiles', d.studentId, {
				placementId: d.placementId,
				status: d.status
			});

			return { success: true, message: `Data ${d.nama} diperbarui.` };
		} catch (err) {
			const code =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (code === '23505') {
				return fail(409, { error: 'NISN sudah digunakan siswa lain.' });
			}
			console.error('[siswa.update]', err);
			return fail(500, { error: 'Gagal memperbarui data siswa.' });
		}
	}
};
