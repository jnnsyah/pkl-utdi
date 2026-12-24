import { json } from '@sveltejs/kit';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { deriveBatchStatus } from '$lib/batch';
import { hashPassword, logAudit } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { pklPlacements, schoolBatches, studentProfiles, users } from '$lib/server/db/schema';
import { generateTempPassword } from '$lib/server/students';
import type { RequestHandler } from './$types';

const uuidSchema = z.string().uuid();
const payloadSchema = z.object({
	studentIds: z.array(z.string().uuid()).min(1).max(500)
});

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user || locals.user.role !== 'ADMIN') {
		return new Response('Akses ditolak', { status: 403 });
	}
	if (!uuidSchema.safeParse(params.id).success) {
		return new Response('Batch tidak ditemukan', { status: 404 });
	}

	const [batch] = await db
		.select({
			id: schoolBatches.id,
			tglMulai: schoolBatches.tglMulai,
			tglSelesai: schoolBatches.tglSelesai,
			status: schoolBatches.status
		})
		.from(schoolBatches)
		.where(eq(schoolBatches.id, params.id));

	if (!batch) {
		return new Response('Batch tidak ditemukan', { status: 404 });
	}

	const derivedStatus = deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status);
	if (derivedStatus === 'Selesai' || derivedStatus === 'Batal') {
		return new Response('Batch yang sudah Selesai atau Batal tidak dapat diubah kredensialnya.', {
			status: 400
		});
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return new Response('Payload JSON tidak valid', { status: 400 });
	}

	const parsed = payloadSchema.safeParse(body);
	if (!parsed.success) {
		return new Response('Daftar siswa tidak valid', { status: 400 });
	}

	const uniqueIds = [...new Set(parsed.data.studentIds)];
	const targets = await db
		.select({
			userId: users.id,
			nama: users.nama,
			email: users.email
		})
		.from(pklPlacements)
		.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
		.innerJoin(users, eq(studentProfiles.userId, users.id))
		.where(
			and(
				eq(pklPlacements.batchId, batch.id),
				inArray(studentProfiles.id, uniqueIds),
				eq(pklPlacements.isAnonymized, false)
			)
		);

	if (targets.length === 0) {
		return new Response('Tidak ada siswa aktif/valid yang dipilih.', { status: 400 });
	}

	const HASH_CONCURRENCY = 4;
	const prepared: Array<(typeof targets)[number] & { tempPassword: string; passwordHash: string }> =
		[];
	for (let i = 0; i < targets.length; i += HASH_CONCURRENCY) {
		const chunk = targets.slice(i, i + HASH_CONCURRENCY);
		const hashed = await Promise.all(
			chunk.map(async (t) => {
				const tempPassword = generateTempPassword();
				const passwordHash = await hashPassword(tempPassword);
				return { ...t, tempPassword, passwordHash };
			})
		);
		prepared.push(...hashed);
	}

	const values = sql.join(
		prepared.map((p) => sql`(${p.userId}::uuid, ${p.passwordHash})`),
		sql`, `
	);
	await db.execute(sql`
		UPDATE ${users} AS u
		SET password_hash = v.password_hash,
			must_change_password = true
		FROM (VALUES ${values}) AS v(id, password_hash)
		WHERE u.id = v.id
	`);

	await logAudit(locals.user.id, 'bulk_reset_credentials', 'school_batches', batch.id, {
		count: prepared.length
	});

	return json({
		credentials: prepared.map((p) => ({
			nama: p.nama,
			email: p.email,
			tempPassword: p.tempPassword
		}))
	});
};
