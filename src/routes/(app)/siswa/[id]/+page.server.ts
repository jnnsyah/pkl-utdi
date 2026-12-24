import { error, fail } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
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
import { anonymizeStudent, checkAnonymizeEligibility } from '$lib/server/anonymize';
import { deriveBatchStatus, formatBatchLabel, todayWibIso } from '$lib/batch';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, parent }) => {
	const { user } = await parent();
	const isAdmin = user.role === 'ADMIN';

	if (!z.string().uuid().safeParse(params.id).success) {
		error(404, 'Siswa tidak ditemukan');
	}

	const [student] = await db
		.select({
			id: studentProfiles.id,
			userId: users.id,
			nama: users.nama,
			email: users.email,
			nisn: studentProfiles.nisn,
			kelas: studentProfiles.kelas,
			jenisKelamin: studentProfiles.jenisKelamin,
			schoolId: schools.id,
			schoolNama: schools.nama,
			schoolKota: schools.kota,
			jurusanKode: majors.kode,
			jurusanNama: majors.nama
		})
		.from(studentProfiles)
		.innerJoin(users, eq(studentProfiles.userId, users.id))
		.innerJoin(schools, eq(studentProfiles.sekolahId, schools.id))
		.leftJoin(majors, eq(studentProfiles.majorId, majors.id))
		.where(eq(studentProfiles.id, params.id));

	if (!student) {
		error(404, 'Siswa tidak ditemukan');
	}

	const rawPlacements = await db
		.select({
			id: pklPlacements.id,
			batchId: schoolBatches.id,
			tglMulai: schoolBatches.tglMulai,
			tglSelesai: schoolBatches.tglSelesai,
			catatanLabel: schoolBatches.catatanLabel,
			batchStatus: schoolBatches.status,
			status: pklPlacements.status,
			isAnonymized: pklPlacements.isAnonymized,
			anonymizedAt: pklPlacements.anonymizedAt
		})
		.from(pklPlacements)
		.innerJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
		.where(eq(pklPlacements.studentId, student.id))
		.orderBy(desc(schoolBatches.tglMulai));

	const todayIso = todayWibIso();
	const placements = rawPlacements.map((p) => ({
		...p,
		batchStatus: deriveBatchStatus(p.tglMulai, p.tglSelesai, p.batchStatus, todayIso),
		batchLabel: formatBatchLabel(p.tglMulai, p.catatanLabel)
	}));

	if (!isAdmin && !placements.some((p) => p.batchStatus === 'Berjalan')) {
		error(403, 'Akses ditolak');
	}

	const isAnonymized = placements.length > 0 && placements.every((p) => p.isAnonymized);
	const canAnonymize =
		isAdmin &&
		checkAnonymizeEligibility(
			placements.map((p) => ({ status: p.status, isAnonymized: p.isAnonymized }))
		).eligible;

	return {
		isAdmin,
		isAnonymized,
		canAnonymize,
		student,
		placements
	};
};

export const actions: Actions = {
	anonymize: async ({ params, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}
		if (!z.string().uuid().safeParse(params.id).success) {
			return fail(404, { error: 'Siswa tidak ditemukan.' });
		}

		const result = await anonymizeStudent(params.id, locals.user.id);
		if (!result.ok) {
			return fail(result.status, { error: result.error });
		}

		return { success: true, message: 'Data alumni berhasil dianonimkan.' };
	}
};
