import { and, eq, inArray } from 'drizzle-orm';
import { db } from './db/index.js';
import {
	oauthAccounts,
	passwordResetOtps,
	pklPlacements,
	sessions,
	studentProfiles,
	users
} from './db/schema.js';
import { logAudit } from './auth.js';

export function buildAnonymizedEmail(userId: string): string {
	return `anon-${userId}@anonymized.local`;
}

export interface PlacementEligibilityInput {
	status: 'Aktif' | 'Selesai' | 'Ditarik' | 'Batal';
	isAnonymized: boolean;
}

export function checkAnonymizeEligibility(placements: PlacementEligibilityInput[]): {
	eligible: boolean;
	reason?: string;
} {
	if (placements.length === 0) {
		return { eligible: false, reason: 'Siswa belum memiliki riwayat penempatan PKL.' };
	}
	if (placements.some((p) => p.status === 'Aktif')) {
		return {
			eligible: false,
			reason: 'Siswa masih memiliki penempatan PKL yang berstatus Aktif.'
		};
	}
	if (placements.every((p) => p.isAnonymized)) {
		return { eligible: false, reason: 'Data alumni sudah dianonimkan.' };
	}
	return { eligible: true };
}

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function applyStudentAnonymization(
	tx: DbTx,
	studentId: string,
	userId: string,
	now: Date
): Promise<string[]> {
	await tx
		.update(users)
		.set({
			email: buildAnonymizedEmail(userId),
			passwordHash: null,
			isActive: false,
			mustChangePassword: false
		})
		.where(eq(users.id, userId));

	await tx.delete(sessions).where(eq(sessions.userId, userId));
	await tx.delete(oauthAccounts).where(eq(oauthAccounts.userId, userId));
	await tx.delete(passwordResetOtps).where(eq(passwordResetOtps.userId, userId));

	await tx
		.update(studentProfiles)
		.set({
			nisn: null
		})
		.where(eq(studentProfiles.id, studentId));

	const updated = await tx
		.update(pklPlacements)
		.set({
			isAnonymized: true,
			anonymizedAt: now
		})
		.where(and(eq(pklPlacements.studentId, studentId), eq(pklPlacements.isAnonymized, false)))
		.returning({ id: pklPlacements.id });

	return updated.map((r) => r.id);
}

export async function anonymizeStudent(
	studentId: string,
	actorId: string
): Promise<{ ok: true; placementIds: string[] } | { ok: false; status: 400 | 404; error: string }> {
	const [student] = await db
		.select({ id: studentProfiles.id, userId: studentProfiles.userId })
		.from(studentProfiles)
		.where(eq(studentProfiles.id, studentId));

	if (!student) {
		return { ok: false, status: 404, error: 'Siswa tidak ditemukan.' };
	}

	const placements = await db
		.select({
			id: pklPlacements.id,
			status: pklPlacements.status,
			isAnonymized: pklPlacements.isAnonymized
		})
		.from(pklPlacements)
		.where(eq(pklPlacements.studentId, studentId));

	const check = checkAnonymizeEligibility(placements);
	if (!check.eligible) {
		return { ok: false, status: 400, error: check.reason ?? 'Tidak dapat menganonimkan siswa.' };
	}

	const now = new Date();
	const placementIds = await db.transaction((tx) =>
		applyStudentAnonymization(tx, student.id, student.userId, now)
	);

	await logAudit(actorId, 'anonymize_alumni', 'student_profiles', student.id, {
		placementIds
	});

	return { ok: true, placementIds };
}

export async function anonymizeBatchAlumni(
	batchId: string,
	actorId: string
): Promise<{ anonymizedCount: number; skippedActiveCount: number }> {
	const batchPlacements = await db
		.select({
			studentId: studentProfiles.id,
			userId: studentProfiles.userId,
			isAnonymized: pklPlacements.isAnonymized
		})
		.from(pklPlacements)
		.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
		.where(eq(pklPlacements.batchId, batchId));

	const candidateMap = new Map<string, string>();
	for (const row of batchPlacements) {
		if (!row.isAnonymized) {
			candidateMap.set(row.studentId, row.userId);
		}
	}

	if (candidateMap.size === 0) {
		return { anonymizedCount: 0, skippedActiveCount: 0 };
	}

	const candidateIds = [...candidateMap.keys()];
	const allPlacements = await db
		.select({
			studentId: pklPlacements.studentId,
			status: pklPlacements.status,
			isAnonymized: pklPlacements.isAnonymized
		})
		.from(pklPlacements)
		.where(inArray(pklPlacements.studentId, candidateIds));

	const grouped = new Map<string, PlacementEligibilityInput[]>();
	for (const p of allPlacements) {
		const list = grouped.get(p.studentId) ?? [];
		list.push({ status: p.status, isAnonymized: p.isAnonymized });
		grouped.set(p.studentId, list);
	}

	const eligibleStudents: Array<{ studentId: string; userId: string }> = [];
	let skippedActiveCount = 0;

	for (const [studentId, userId] of candidateMap) {
		const list = grouped.get(studentId) ?? [];
		const check = checkAnonymizeEligibility(list);
		if (check.eligible) {
			eligibleStudents.push({ studentId, userId });
		} else if (list.some((p) => p.status === 'Aktif')) {
			skippedActiveCount++;
		}
	}

	if (eligibleStudents.length === 0) {
		return { anonymizedCount: 0, skippedActiveCount };
	}

	const now = new Date();
	await db.transaction(async (tx) => {
		for (const s of eligibleStudents) {
			await applyStudentAnonymization(tx, s.studentId, s.userId, now);
		}
	});

	await logAudit(actorId, 'anonymize_batch_alumni', 'school_batches', batchId, {
		anonymizedCount: eligibleStudents.length,
		skippedActiveCount
	});

	return { anonymizedCount: eligibleStudents.length, skippedActiveCount };
}
