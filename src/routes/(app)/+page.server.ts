import { eq, and, sql, asc } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	schools,
	academicYears,
	tracks,
	schoolBatches,
	pklPlacements
} from '$lib/server/db/schema';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	const isAdmin = user.role === 'ADMIN';

	const runningBatchesRaw = await db
		.select({
			id: schoolBatches.id,
			namaGelombang: schoolBatches.namaGelombang,
			tglMulai: schoolBatches.tglMulai,
			tglSelesai: schoolBatches.tglSelesai,
			status: schoolBatches.status,
			kuotaDiterima: schoolBatches.kuotaDiterima,
			schoolId: schools.id,
			schoolNama: schools.nama,
			schoolKota: schools.kota,
			academicYear: academicYears.label,
			activeStudents: sql<number>`count(${pklPlacements.id})::int`
		})
		.from(schoolBatches)
		.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
		.innerJoin(academicYears, eq(schoolBatches.academicYearId, academicYears.id))
		.leftJoin(
			pklPlacements,
			and(eq(pklPlacements.batchId, schoolBatches.id), eq(pklPlacements.status, 'Aktif'))
		)
		.where(eq(schoolBatches.status, 'Berjalan'))
		.groupBy(schoolBatches.id, schools.id, academicYears.id)
		.orderBy(asc(schoolBatches.tglSelesai), asc(schools.nama));

	const today = new Date();
	today.setHours(0, 0, 0, 0);

	const runningBatches = runningBatchesRaw.map((batch) => {
		let sisaHari: number | null = null;
		if (batch.tglSelesai) {
			const end = new Date(batch.tglSelesai + 'T00:00:00');
			sisaHari = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
		}
		return {
			...batch,
			sisaHari
		};
	});

	const pendingBatches = isAdmin
		? await db
				.select({
					id: schoolBatches.id,
					namaGelombang: schoolBatches.namaGelombang,
					kuotaDiminta: schoolBatches.kuotaDiminta,
					tglSurat: schoolBatches.tglSurat,
					status: schoolBatches.status,
					schoolNama: schools.nama,
					academicYear: academicYears.label
				})
				.from(schoolBatches)
				.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
				.innerJoin(academicYears, eq(schoolBatches.academicYearId, academicYears.id))
				.where(eq(schoolBatches.status, 'Diajukan'))
				.orderBy(asc(schoolBatches.tglSurat), asc(schools.nama))
		: [];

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
				: and(eq(pklPlacements.status, 'Aktif'), eq(schoolBatches.status, 'Berjalan'))
		)
		.groupBy(schools.id, schools.nama)
		.orderBy(sql`count(${pklPlacements.id}) desc`, asc(schools.nama));

	const trackBreakdown = await db
		.select({
			trackId: tracks.id,
			trackNama: tracks.nama,
			count: sql<number>`count(${pklPlacements.id})::int`
		})
		.from(pklPlacements)
		.innerJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
		.innerJoin(tracks, eq(pklPlacements.trackId, tracks.id))
		.where(
			isAdmin
				? and(eq(pklPlacements.status, 'Aktif'), eq(tracks.isActive, true))
				: and(
						eq(pklPlacements.status, 'Aktif'),
						eq(schoolBatches.status, 'Berjalan'),
						eq(tracks.isActive, true)
					)
		)
		.groupBy(tracks.id, tracks.nama)
		.orderBy(sql`count(${pklPlacements.id}) desc`, asc(tracks.nama));

	return {
		isAdmin,
		stats: {
			activeStudents: activeStudentsCount,
			runningBatches: runningBatches.length,
			pendingBatches: pendingBatches.length,
			totalSchools: totalSchoolsCount
		},
		runningBatches,
		pendingBatches,
		schoolBreakdown,
		trackBreakdown
	};
};
