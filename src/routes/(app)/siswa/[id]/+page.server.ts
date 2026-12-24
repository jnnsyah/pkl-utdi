import { error } from '@sveltejs/kit';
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
import { deriveBatchStatus, formatBatchLabel, todayWibIso } from '$lib/batch';
import type { PageServerLoad } from './$types';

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
			status: pklPlacements.status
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

	return {
		isAdmin,
		student,
		placements
	};
};
