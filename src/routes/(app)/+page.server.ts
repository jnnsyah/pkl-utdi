import { eq, and, notInArray, gt, lte, gte, sql, asc } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { schools, schoolBatches, pklPlacements } from '$lib/server/db/schema';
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

	const schoolBreakdown = await db
		.select({
			schoolId: schools.id,
			schoolNama: schools.nama,
			count: sql<number>`count(${pklPlacements.id})::int`
		})
		.from(pklPlacements)
		.innerJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
		.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
		.where(
			isAdmin
				? eq(pklPlacements.status, 'Aktif')
				: and(eq(pklPlacements.status, 'Aktif'), runningWhere)
		)
		.groupBy(schools.id, schools.nama)
		.orderBy(sql`count(${pklPlacements.id}) desc`, asc(schools.nama));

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
		schoolBreakdown
	};
};
