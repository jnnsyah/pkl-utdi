import { eq, and, notInArray, gt, lte, gte, lt, ne, or, sql, asc, desc } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	majors,
	schools,
	schoolBatches,
	pklPlacements,
	studentProfiles
} from '$lib/server/db/schema';
import { deriveBatchStatus, formatBatchLabel, todayWibIso } from '$lib/batch';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	const isAdmin = user.role === 'ADMIN';
	const todayIso = todayWibIso();

	const runningWhere = and(
		notInArray(schoolBatches.status, ['Batal', 'Selesai']),
		lte(schoolBatches.tglMulai, todayIso),
		gte(schoolBatches.tglSelesai, todayIso)
	);

	const runningBatchesRaw = await db
		.select({
			id: schoolBatches.id,
			tglMulai: schoolBatches.tglMulai,
			tglSelesai: schoolBatches.tglSelesai,
			catatanLabel: schoolBatches.catatanLabel,
			status: schoolBatches.status,
			schoolId: schools.id,
			schoolNama: schools.nama,
			schoolKota: schools.kota,
			activeStudents: sql<number>`count(${pklPlacements.id})::int`
		})
		.from(schoolBatches)
		.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
		.leftJoin(
			pklPlacements,
			and(eq(pklPlacements.batchId, schoolBatches.id), eq(pklPlacements.status, 'Aktif'))
		)
		.where(runningWhere)
		.groupBy(schoolBatches.id, schools.id)
		.orderBy(asc(schoolBatches.tglSelesai), asc(schools.nama));

	const today = new Date(`${todayIso}T00:00:00Z`);

	const runningBatches = runningBatchesRaw.map((batch) => {
		const end = new Date(`${batch.tglSelesai}T00:00:00Z`);
		const sisaHari = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
		return {
			...batch,
			status: deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status, todayIso),
			label: formatBatchLabel(batch.tglMulai, batch.catatanLabel),
			sisaHari
		};
	});

	const scheduledBatchesRaw = isAdmin
		? await db
				.select({
					id: schoolBatches.id,
					schoolId: schools.id,
					tglMulai: schoolBatches.tglMulai,
					tglSelesai: schoolBatches.tglSelesai,
					catatanLabel: schoolBatches.catatanLabel,
					status: schoolBatches.status,
					schoolNama: schools.nama,
					studentCount: sql<number>`count(${pklPlacements.id})::int`
				})
				.from(schoolBatches)
				.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
				.leftJoin(pklPlacements, eq(pklPlacements.batchId, schoolBatches.id))
				.where(
					and(
						notInArray(schoolBatches.status, ['Batal', 'Selesai']),
						gt(schoolBatches.tglMulai, todayIso)
					)
				)
				.groupBy(schoolBatches.id, schools.id)
				.orderBy(asc(schoolBatches.tglMulai), asc(schools.nama))
		: [];

	const scheduledBatches = scheduledBatchesRaw.map((batch) => ({
		...batch,
		status: deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status, todayIso),
		label: formatBatchLabel(batch.tglMulai, batch.catatanLabel)
	}));

	const recentFinishedBatchesRaw = isAdmin
		? await db
				.select({
					id: schoolBatches.id,
					schoolId: schools.id,
					tglMulai: schoolBatches.tglMulai,
					tglSelesai: schoolBatches.tglSelesai,
					catatanLabel: schoolBatches.catatanLabel,
					status: schoolBatches.status,
					schoolNama: schools.nama,
					studentCount: sql<number>`count(${pklPlacements.id})::int`
				})
				.from(schoolBatches)
				.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
				.leftJoin(pklPlacements, eq(pklPlacements.batchId, schoolBatches.id))
				.where(
					or(
						eq(schoolBatches.status, 'Selesai'),
						and(ne(schoolBatches.status, 'Batal'), lt(schoolBatches.tglSelesai, todayIso))
					)
				)
				.groupBy(schoolBatches.id, schools.id)
				.orderBy(desc(schoolBatches.tglSelesai), asc(schools.nama))
				.limit(5)
		: [];

	const recentFinishedBatches = recentFinishedBatchesRaw.map((batch) => ({
		...batch,
		status: deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status, todayIso),
		label: formatBatchLabel(batch.tglMulai, batch.catatanLabel)
	}));

	const activeStudentsInRunning = runningBatches.reduce((sum, b) => sum + b.activeStudents, 0);
	let activeStudentsCount = activeStudentsInRunning;
	let totalSchoolsCount = new Set(runningBatches.map((b) => b.schoolId)).size;

	if (isAdmin) {
		const [studentCountRow] = await db
			.select({ count: sql<number>`count(*)::int` })
			.from(pklPlacements)
			.where(eq(pklPlacements.status, 'Aktif'));
		activeStudentsCount = studentCountRow?.count ?? 0;

		const [schoolCountRow] = await db
			.select({ count: sql<number>`count(*)::int` })
			.from(schools);
		totalSchoolsCount = schoolCountRow?.count ?? 0;
	}

	const majorBreakdown = await db
		.select({
			majorId: majors.id,
			kode: majors.kode,
			nama: majors.nama,
			count: sql<number>`count(${pklPlacements.id})::int`
		})
		.from(pklPlacements)
		.innerJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
		.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
		.innerJoin(majors, eq(studentProfiles.majorId, majors.id))
		.where(
			isAdmin
				? eq(pklPlacements.status, 'Aktif')
				: and(eq(pklPlacements.status, 'Aktif'), runningWhere)
		)
		.groupBy(majors.id, majors.kode, majors.nama)
		.orderBy(sql`count(${pklPlacements.id}) desc`, asc(majors.kode));

	return {
		isAdmin,
		stats: {
			activeStudents: activeStudentsCount,
			runningBatches: runningBatches.length,
			scheduledBatches: scheduledBatches.length,
			totalSchools: totalSchoolsCount
		},
		runningBatches,
		scheduledBatches,
		recentFinishedBatches,
		majorBreakdown
	};
};
