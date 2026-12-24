import { json } from '@sveltejs/kit';
import { and, eq, gte, ilike, isNull, lte, notInArray, or } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { users, schools, studentProfiles, pklPlacements, schoolBatches } from '$lib/server/db/schema';
import { todayWibIso } from '$lib/batch';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user || locals.user.role === 'SISWA') {
		return json({ results: [] }, { status: 401 });
	}

	const raw = url.searchParams.get('q')?.trim() ?? '';
	if (raw.length < 2) {
		return json({ results: [] });
	}

	const pattern = `%${raw}%`;
	const isAdmin = locals.user.role === 'ADMIN';
	const todayIso = todayWibIso();

	const studentRows = await db
		.select({
			id: studentProfiles.id,
			nama: users.nama,
			email: users.email,
			nisn: studentProfiles.nisn,
			schoolNama: schools.nama
		})
		.from(studentProfiles)
		.innerJoin(users, eq(studentProfiles.userId, users.id))
		.innerJoin(schools, eq(studentProfiles.sekolahId, schools.id))
		.leftJoin(pklPlacements, eq(pklPlacements.studentId, studentProfiles.id))
		.leftJoin(schoolBatches, eq(pklPlacements.batchId, schoolBatches.id))
		.where(
			and(
				or(
					ilike(users.nama, pattern),
					ilike(users.email, pattern),
					ilike(studentProfiles.nisn, pattern),
					ilike(schools.nama, pattern)
				),
				or(isNull(pklPlacements.id), eq(pklPlacements.isAnonymized, false)),
				isAdmin
					? undefined
					: and(
							notInArray(schoolBatches.status, ['Batal', 'Selesai']),
							lte(schoolBatches.tglMulai, todayIso),
							gte(schoolBatches.tglSelesai, todayIso)
						)
			)
		)
		.limit(8);

	const schoolRows = await db
		.select({
			id: schools.id,
			nama: schools.nama,
			kota: schools.kota,
			npsn: schools.npsn
		})
		.from(schools)
		.where(or(ilike(schools.nama, pattern), ilike(schools.kota, pattern)))
		.limit(5);

	const mentorRows = isAdmin
		? await db
				.select({
					id: users.id,
					nama: users.nama,
					email: users.email,
					nim: users.nim
				})
				.from(users)
				.where(
					and(
						eq(users.role, 'MENTOR'),
						or(ilike(users.nama, pattern), ilike(users.email, pattern), ilike(users.nim, pattern))
					)
				)
				.limit(5)
		: [];

	const seenStudents = new Set<string>();
	const results = [
		...studentRows
			.filter((r) => {
				if (seenStudents.has(r.id)) return false;
				seenStudents.add(r.id);
				return true;
			})
			.map((r) => ({
				type: 'student' as const,
				id: r.id,
				title: r.nama,
				subtitle: `${r.schoolNama} · ${r.email}`,
				meta: r.nisn ?? undefined
			})),
		...schoolRows.map((r) => ({
			type: 'school' as const,
			id: r.id,
			title: r.nama,
			subtitle: r.kota ?? 'Kota belum diisi',
			meta: r.npsn ?? undefined
		})),
		...mentorRows.map((r) => ({
			type: 'mentor' as const,
			id: r.id,
			title: r.nama,
			subtitle: r.email,
			meta: r.nim ?? undefined
		}))
	];

	return json({ results });
};
