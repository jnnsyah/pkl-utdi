import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { formatBatchLabel } from '$lib/batch';
import { logAudit } from '$lib/server/auth';
import { credentialsPayloadSchema } from '$lib/server/batch-credentials';
import { db } from '$lib/server/db';
import { pklPlacements, schoolBatches, schools, studentProfiles, users } from '$lib/server/db/schema';
import { createMailTransporter, sendStudentCredentialEmail } from '$lib/server/mail';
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
		.select({
			id: schoolBatches.id,
			tglMulai: schoolBatches.tglMulai,
			catatanLabel: schoolBatches.catatanLabel,
			schoolNama: schools.nama
		})
		.from(schoolBatches)
		.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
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

	const batchStudents = await db
		.select({ email: users.email })
		.from(pklPlacements)
		.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
		.innerJoin(users, eq(studentProfiles.userId, users.id))
		.where(eq(pklPlacements.batchId, batch.id));

	const transporter = createMailTransporter(true);
	if (!transporter) {
		return new Response('Konfigurasi SMTP belum diatur di server', { status: 503 });
	}

	const allowedEmails = new Set(batchStudents.map((s) => s.email.toLowerCase()));
	const batchLabel = formatBatchLabel(batch.tglMulai, batch.catatanLabel);
	const actorId = locals.user.id;
	const items = parsed.data.credentials;
	const SEND_CONCURRENCY = 5;

	const encoder = new TextEncoder();
	const stream = new ReadableStream({
		async start(controller) {
			let sent = 0;
			let failed = 0;

			const emit = (payload: { email: string; status: 'sent' | 'failed'; error?: string }) => {
				try {
					controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
				} catch {
					// Stream already closed/cancelled by client
				}
			};

			try {
				for (let i = 0; i < items.length; i += SEND_CONCURRENCY) {
					if (request.signal.aborted) break;
					const chunk = items.slice(i, i + SEND_CONCURRENCY);

					await Promise.all(
						chunk.map(async (item) => {
							if (!allowedEmails.has(item.email)) {
								failed++;
								emit({
									email: item.email,
									status: 'failed',
									error: 'Email tidak terdaftar di batch ini'
								});
								return;
							}

							try {
								await sendStudentCredentialEmail(
									{
										to: item.email,
										nama: item.nama,
										tempPassword: item.tempPassword,
										schoolNama: batch.schoolNama,
										batchLabel
									},
									transporter
								);
								sent++;
								emit({ email: item.email, status: 'sent' });
							} catch (err) {
								failed++;
								const message = err instanceof Error ? err.message : 'Gagal mengirim email';
								emit({ email: item.email, status: 'failed', error: message });
							}
						})
					);
				}
			} finally {
				transporter.close();
				await logAudit(actorId, 'send_credentials', 'school_batches', batch.id, {
					total: items.length,
					sent,
					failed
				});
				try {
					controller.close();
				} catch {
					// Ignore if stream already closed
				}
			}
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'application/x-ndjson; charset=utf-8',
			'Cache-Control': 'no-cache'
		}
	});
};
