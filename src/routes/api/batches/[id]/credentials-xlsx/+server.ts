import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { schoolBatches } from '$lib/server/db/schema';
import {
	buildCredentialsWorkbook,
	credentialsPayloadSchema
} from '$lib/server/batch-credentials';
import type { RequestHandler } from './$types';

const uuidSchema = z.string().uuid();

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user || locals.user.role !== 'ADMIN') {
		return new Response('Akses ditolak', { status: 403 });
	}
	if (!uuidSchema.safeParse(params.id).success) {
		return new Response('Batch tidak ditemukan', { status: 404 });
	}

	const [batch] = await db
		.select({ id: schoolBatches.id, tglMulai: schoolBatches.tglMulai })
		.from(schoolBatches)
		.where(eq(schoolBatches.id, params.id));

	if (!batch) {
		return new Response('Batch tidak ditemukan', { status: 404 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return new Response('Payload JSON tidak valid', { status: 400 });
	}

	const parsed = credentialsPayloadSchema.safeParse(body);
	if (!parsed.success) {
		return new Response('Data kredensial tidak valid', { status: 400 });
	}

	const bytes = await buildCredentialsWorkbook(parsed.data.credentials);

	return new Response(new Uint8Array(bytes), {
		headers: {
			'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'Content-Disposition': `attachment; filename="kredensial-siswa-${batch.tglMulai}.xlsx"`
		}
	});
};
