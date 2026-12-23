import { redirect } from '@sveltejs/kit';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { schools, schoolBatches, studentProfiles } from '$lib/server/db/schema';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	if (user.role !== 'ADMIN') {
		redirect(302, '/');
	}

	const rows = await db
		.select({
			id: schools.id,
			nama: schools.nama,
			npsn: schools.npsn,
			kota: schools.kota,
			batchCount: sql<number>`count(distinct ${schoolBatches.id})::int`,
			studentCount: sql<number>`count(distinct ${studentProfiles.id})::int`
		})
		.from(schools)
		.leftJoin(schoolBatches, eq(schoolBatches.schoolId, schools.id))
		.leftJoin(studentProfiles, eq(studentProfiles.sekolahId, schools.id))
		.groupBy(schools.id)
		.orderBy(asc(schools.nama));

	return {
		schools: rows
	};
};
