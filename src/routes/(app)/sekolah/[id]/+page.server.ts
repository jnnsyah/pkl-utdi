import { error, redirect } from '@sveltejs/kit';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import {
	majors,
	pklPlacements,
	schools,
	schoolBatches,
	studentProfiles
} from '$lib/server/db/schema';
import { batchYearFromDate, deriveBatchStatus, formatBatchLabel } from '$lib/batch';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, parent }) => {
	const { user } = await parent();
	if (user.role !== 'ADMIN') {
		redirect(302, '/');
	}

	if (!z.string().uuid().safeParse(params.id).success) {
		error(404, 'Sekolah tidak ditemukan');
	}

	const [school] = await db.select().from(schools).where(eq(schools.id, params.id));
	if (!school) {
		error(404, 'Sekolah tidak ditemukan');
	}

	const [rawBatches, derivedMajors] = await Promise.all([
		db
			.select({
				id: schoolBatches.id,
				tglMulai: schoolBatches.tglMulai,
				tglSelesai: schoolBatches.tglSelesai,
				catatanLabel: schoolBatches.catatanLabel,
				status: schoolBatches.status,
				catatanEvaluasi: schoolBatches.catatanEvaluasi,
				studentCount: sql<number>`count(${pklPlacements.id})::int`
			})
			.from(schoolBatches)
			.leftJoin(pklPlacements, eq(pklPlacements.batchId, schoolBatches.id))
			.where(eq(schoolBatches.schoolId, params.id))
			.groupBy(schoolBatches.id)
			.orderBy(desc(schoolBatches.tglMulai)),
		db
			.selectDistinct({
				id: majors.id,
				kode: majors.kode,
				nama: majors.nama
			})
			.from(studentProfiles)
			.innerJoin(majors, eq(studentProfiles.majorId, majors.id))
			.where(eq(studentProfiles.sekolahId, params.id))
			.orderBy(asc(majors.kode))
	]);

	const batches = rawBatches.map((b) => ({
		...b,
		status: deriveBatchStatus(b.tglMulai, b.tglSelesai, b.status),
		label: formatBatchLabel(b.tglMulai, b.catatanLabel),
		year: batchYearFromDate(b.tglMulai)
	}));

	return {
		school,
		batches,
		majors: derivedMajors
	};
};
