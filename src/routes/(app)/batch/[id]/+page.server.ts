import { error, fail } from '@sveltejs/kit';
import ExcelJS from 'exceljs';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import {
	majors,
	pklPlacements,
	schools,
	schoolBatches,
	studentProfiles,
	users
} from '$lib/server/db/schema';
import { hashPassword, logAudit } from '$lib/server/auth';
import { anonymizeBatchAlumni } from '$lib/server/anonymize';
import { deriveBatchStatus, formatBatchLabel } from '$lib/batch';
import { normalizeJenisKelamin } from '$lib/student';
import { generateTempPassword } from '$lib/server/students';
import type { Actions, PageServerLoad } from './$types';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 500;
const KELAS_OPTIONS = ['X', 'XI', 'XII', 'XIII'] as const;
const uuidSchema = z.string().uuid();

const studentRowSchema = z.object({
	nisn: z
		.string()
		.trim()
		.optional()
		.transform((v) => (v && v.length > 0 ? v : null))
		.refine((v) => v === null || /^\d{10}$/.test(v), {
			message: 'NISN harus 10 digit angka'
		}),
	nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(150),
	email: z.string().trim().toLowerCase().email('Format email tidak valid'),
	kelas: z
		.string()
		.trim()
		.optional()
		.transform((v) => (v && v.length > 0 ? v.toUpperCase() : null))
		.refine((v) => v === null || (KELAS_OPTIONS as readonly string[]).includes(v), {
			message: 'Kelas harus X, XI, XII, atau XIII'
		}),
	jurusan: z
		.string()
		.trim()
		.optional()
		.transform((v) => (v && v.length > 0 ? v.toUpperCase() : null)),
	jenisKelamin: z
		.string()
		.optional()
		.transform((v) => normalizeJenisKelamin(v))
		.refine((v) => v !== undefined, {
			message: 'Jenis kelamin harus Laki-laki (L) atau Perempuan (P)'
		})
});

export interface ImportPreviewRow {
	rowNumber: number;
	nisn: string;
	nama: string;
	email: string;
	kelas: string;
	jurusan: string;
	jenisKelamin: string;
	status: 'baru' | 'duplikat' | 'error';
	reason?: string;
}

function cellToText(val: ExcelJS.CellValue): string {
	if (val === null || val === undefined) return '';
	if (typeof val === 'string') return val.trim();
	if (typeof val === 'number') return String(val);
	if (typeof val === 'object' && 'text' in val && typeof val.text === 'string') {
		return val.text.trim();
	}
	if (typeof val === 'object' && 'result' in val && val.result !== undefined) {
		return String(val.result).trim();
	}
	return String(val).trim();
}

async function resolveMajorId(
	tx: typeof db,
	kode: string | null
): Promise<string | null> {
	if (!kode) return null;
	const cleanKode = kode.trim().toUpperCase();
	if (!cleanKode) return null;

	const [row] = await tx
		.select({ id: majors.id })
		.from(majors)
		.where(eq(majors.kode, cleanKode));
	return row?.id ?? null;
}

export const load: PageServerLoad = async ({ params, parent }) => {
	const { user } = await parent();
	const isAdmin = user.role === 'ADMIN';

	if (!uuidSchema.safeParse(params.id).success) {
		error(404, 'Batch tidak ditemukan');
	}

	const [batch] = await db
		.select({
			id: schoolBatches.id,
			schoolId: schools.id,
			schoolNama: schools.nama,
			schoolNpsn: schools.npsn,
			schoolKota: schools.kota,
			tglMulai: schoolBatches.tglMulai,
			tglSelesai: schoolBatches.tglSelesai,
			catatanLabel: schoolBatches.catatanLabel,
			status: schoolBatches.status
		})
		.from(schoolBatches)
		.innerJoin(schools, eq(schoolBatches.schoolId, schools.id))
		.where(eq(schoolBatches.id, params.id));

	if (!batch) {
		error(404, 'Batch tidak ditemukan');
	}

	const derivedStatus = deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status);

	if (!isAdmin && derivedStatus !== 'Berjalan') {
		error(403, 'Akses ditolak');
	}

	const [students, majorOptions] = await Promise.all([
		db
			.select({
				placementId: pklPlacements.id,
				studentId: studentProfiles.id,
				nama: users.nama,
				email: users.email,
				nisn: studentProfiles.nisn,
				kelas: studentProfiles.kelas,
				jenisKelamin: studentProfiles.jenisKelamin,
				jurusanKode: majors.kode,
				status: pklPlacements.status,
				isAnonymized: pklPlacements.isAnonymized
			})
			.from(pklPlacements)
			.innerJoin(studentProfiles, eq(pklPlacements.studentId, studentProfiles.id))
			.innerJoin(users, eq(studentProfiles.userId, users.id))
			.leftJoin(majors, eq(studentProfiles.majorId, majors.id))
			.where(eq(pklPlacements.batchId, params.id))
			.orderBy(asc(users.nama)),
		db
			.select({ id: majors.id, kode: majors.kode, nama: majors.nama })
			.from(majors)
			.where(eq(majors.isActive, true))
			.orderBy(asc(majors.kode))
	]);

	const anonymizableCount = students.filter(
		(s) => s.status !== 'Aktif' && !s.isAnonymized
	).length;

	return {
		isAdmin,
		anonymizableCount,
		batch: {
			...batch,
			status: derivedStatus,
			label: formatBatchLabel(batch.tglMulai, batch.catatanLabel)
		},
		students,
		majorOptions
	};
};

export const actions: Actions = {
	toggleCancel: async ({ params, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}
		if (!uuidSchema.safeParse(params.id).success) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}
		const [batch] = await db
			.select({
				tglMulai: schoolBatches.tglMulai,
				tglSelesai: schoolBatches.tglSelesai,
				status: schoolBatches.status
			})
			.from(schoolBatches)
			.where(eq(schoolBatches.id, params.id));

		if (!batch) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}
		if (deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status) === 'Selesai') {
			return fail(400, { error: 'Batch yang sudah Selesai tidak dapat dibatalkan.' });
		}

		const nextStatus =
			batch.status === 'Batal' ? deriveBatchStatus(batch.tglMulai, batch.tglSelesai) : 'Batal';

		await db
			.update(schoolBatches)
			.set({ status: nextStatus })
			.where(eq(schoolBatches.id, params.id));
		await logAudit(locals.user.id, 'status_change', 'school_batches', params.id, {
			from: batch.status,
			to: nextStatus
		});
		return {
			success: true,
			message: nextStatus === 'Batal' ? 'Batch dibatalkan.' : `Batch dipulihkan (${nextStatus}).`
		};
	},

	toggleComplete: async ({ params, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}
		if (!uuidSchema.safeParse(params.id).success) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}
		const [batch] = await db
			.select({
				tglMulai: schoolBatches.tglMulai,
				tglSelesai: schoolBatches.tglSelesai,
				status: schoolBatches.status
			})
			.from(schoolBatches)
			.where(eq(schoolBatches.id, params.id));

		if (!batch) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}
		if (batch.status === 'Batal') {
			return fail(400, { error: 'Batch yang dibatalkan tidak dapat diselesaikan.' });
		}

		const batchId = params.id;
		const actorId = locals.user.id;

		if (batch.status === 'Selesai') {
			return fail(400, { error: 'Batch yang sudah diselesaikan tidak dapat dipulihkan.' });
		}

		const completedCount = await db.transaction(async (tx) => {
			await tx
				.update(schoolBatches)
				.set({ status: 'Selesai' })
				.where(eq(schoolBatches.id, batchId));

			const updatedPlacements = await tx
				.update(pklPlacements)
				.set({ status: 'Selesai' })
				.where(and(eq(pklPlacements.batchId, batchId), eq(pklPlacements.status, 'Aktif')))
				.returning({ id: pklPlacements.id });

			return updatedPlacements.length;
		});

		const { anonymizedCount, skippedActiveCount } = await anonymizeBatchAlumni(batchId, actorId);

		await logAudit(actorId, 'status_change', 'school_batches', batchId, {
			from: batch.status,
			to: 'Selesai',
			completedPlacementsCount: completedCount,
			anonymizedCount,
			skippedActiveCount
		});

		const parts: string[] = [];
		if (completedCount > 0) parts.push(`${completedCount} siswa ditandai Selesai`);
		if (anonymizedCount > 0) parts.push(`${anonymizedCount} alumni dianonimkan`);
		if (skippedActiveCount > 0) parts.push(`${skippedActiveCount} masih aktif di batch lain`);

		return {
			success: true,
			message: parts.length > 0 ? `Batch diselesaikan (${parts.join(', ')}).` : 'Batch ditandai Selesai.'
		};
	},

	anonymizeAlumni: async ({ params, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}
		if (!uuidSchema.safeParse(params.id).success) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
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
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}

		const derivedStatus = deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status);
		if (derivedStatus !== 'Selesai' && derivedStatus !== 'Batal') {
			return fail(400, { error: 'Hanya batch yang sudah Selesai atau Batal yang dapat dianonimkan.' });
		}

		const { anonymizedCount, skippedActiveCount } = await anonymizeBatchAlumni(
			params.id,
			locals.user.id
		);

		if (anonymizedCount === 0) {
			return fail(400, {
				error:
					skippedActiveCount > 0
						? 'Tidak ada alumni yang dapat dianonimkan karena masih memiliki penempatan Aktif.'
						: 'Tidak ada data alumni baru yang perlu dianonimkan.'
			});
		}

		const msg =
			skippedActiveCount > 0
				? `${anonymizedCount} alumni dianonimkan (${skippedActiveCount} dilewati karena masih aktif di batch lain).`
				: `${anonymizedCount} alumni berhasil dianonimkan.`;

		return { success: true, message: msg };
	},

	addStudent: async ({ params, request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}
		if (!uuidSchema.safeParse(params.id).success) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}

		const [batch] = await db
			.select()
			.from(schoolBatches)
			.where(eq(schoolBatches.id, params.id));
		if (!batch) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}
		if (deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status) === 'Selesai') {
			return fail(400, { error: 'Batch yang sudah Selesai tidak dapat ditambah siswa.' });
		}

		const fd = await request.formData();
		const parsed = studentRowSchema.safeParse({
			nisn: fd.get('nisn') ?? undefined,
			nama: fd.get('nama') ?? '',
			email: fd.get('email') ?? '',
			kelas: fd.get('kelas') ?? undefined,
			jurusan: fd.get('jurusan') ?? undefined,
			jenisKelamin: fd.get('jenisKelamin')?.toString() ?? undefined
		});

		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Data siswa tidak valid.'
			});
		}

		const d = parsed.data;
		const [existingUser] = await db
			.select({ id: users.id })
			.from(users)
			.where(eq(users.email, d.email));
		if (existingUser) {
			return fail(409, { error: `Email ${d.email} sudah terdaftar.` });
		}

		if (d.jurusan) {
			const [m] = await db
				.select({ id: majors.id })
				.from(majors)
				.where(eq(majors.kode, d.jurusan));
			if (!m) {
				return fail(400, { error: `Jurusan ${d.jurusan} tidak ada di master data.` });
			}
		}

		const tempPassword = generateTempPassword();
		const passwordHash = await hashPassword(tempPassword);

		try {
			await db.transaction(async (tx) => {
				const majorId = await resolveMajorId(tx as unknown as typeof db, d.jurusan);

				const [newUser] = await tx
					.insert(users)
					.values({
						email: d.email,
						passwordHash,
						nama: d.nama,
						role: 'SISWA',
						isActive: true,
						mustChangePassword: true
					})
					.returning({ id: users.id });

				const [profile] = await tx
					.insert(studentProfiles)
					.values({
						userId: newUser.id,
						sekolahId: batch.schoolId,
						majorId,
						nisn: d.nisn,
						kelas: d.kelas,
						jenisKelamin: d.jenisKelamin
					})
					.returning({ id: studentProfiles.id });

				await tx.insert(pklPlacements).values({
					studentId: profile.id,
					batchId: batch.id,
					tglMulai: batch.tglMulai,
					tglSelesai: batch.tglSelesai,
					status: 'Aktif'
				});
			});

			await logAudit(locals.user.id, 'create_student', 'student_profiles', null, {
				batchId: batch.id,
				email: d.email
			});

			return {
				success: true,
				message: `Siswa ${d.nama} ditambahkan.`,
				credentials: [{ nama: d.nama, email: d.email, tempPassword }]
			};
		} catch (err) {
			const code =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (code === '23505') {
				return fail(409, { error: 'Email atau NISN sudah terdaftar.' });
			}
			console.error('[batch.addStudent]', err);
			return fail(500, { error: 'Gagal menambahkan siswa.' });
		}
	},

	previewImport: async ({ params, request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}
		if (!uuidSchema.safeParse(params.id).success) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}

		const [batch] = await db
			.select({ id: schoolBatches.id, schoolId: schoolBatches.schoolId })
			.from(schoolBatches)
			.where(eq(schoolBatches.id, params.id));
		if (!batch) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}

		const fd = await request.formData();
		const file = fd.get('file');
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { error: 'Pilih file .xlsx terlebih dahulu.' });
		}
		if (file.size > MAX_IMPORT_BYTES) {
			return fail(400, { error: 'Ukuran file maksimal 5 MB.' });
		}

		const wb = new ExcelJS.Workbook();
		try {
			await wb.xlsx.load(await file.arrayBuffer());
		} catch {
			return fail(400, { error: 'File tidak valid atau bukan format .xlsx.' });
		}

		const ws = wb.worksheets[0];
		if (!ws) {
			return fail(400, { error: 'Sheet tidak ditemukan di file.' });
		}

		const headers: Record<string, number> = {};
		ws.getRow(1).eachCell((cell, colNumber) => {
			headers[cellToText(cell.value).toLowerCase()] = colNumber;
		});

		if (!headers.nama_lengkap || !headers.email) {
			return fail(400, {
				error: 'Header wajib: nama_lengkap dan email. Gunakan template .xlsx.'
			});
		}

		const rawRows: Array<{
			rowNumber: number;
			nisn: string;
			nama: string;
			email: string;
			kelas: string;
			jurusan: string;
			jenisKelamin: string;
		}> = [];

		const jkHeader = headers.jenis_kelamin ?? headers['jenis kelamin'];

		for (let r = 2; r <= ws.rowCount; r++) {
			const row = ws.getRow(r);
			const nisn = headers.nisn ? cellToText(row.getCell(headers.nisn).value) : '';
			const nama = cellToText(row.getCell(headers.nama_lengkap).value);
			const email = cellToText(row.getCell(headers.email).value).toLowerCase();
			const kelas = headers.kelas ? cellToText(row.getCell(headers.kelas).value).toUpperCase() : '';
			const jurusan = headers.jurusan
				? cellToText(row.getCell(headers.jurusan).value).toUpperCase()
				: '';
			const jenisKelaminRaw = jkHeader ? cellToText(row.getCell(jkHeader).value) : '';
			const jenisKelamin = normalizeJenisKelamin(jenisKelaminRaw) ?? jenisKelaminRaw;

			if (!nisn && !nama && !email && !kelas && !jurusan && !jenisKelaminRaw) continue;
			rawRows.push({ rowNumber: r, nisn, nama, email, kelas, jurusan, jenisKelamin });
			if (rawRows.length > MAX_IMPORT_ROWS) {
				return fail(400, { error: `Maksimal ${MAX_IMPORT_ROWS} baris per import.` });
			}
		}

		if (rawRows.length === 0) {
			return fail(400, { error: 'File tidak memiliki baris data siswa.' });
		}

		const emails = rawRows.map((r) => r.email).filter(Boolean);
		const nisns = rawRows.map((r) => r.nisn).filter(Boolean);
		const [existingUsers, existingNisnRows, activeMajors] = await Promise.all([
			emails.length > 0
				? db.select({ email: users.email }).from(users).where(inArray(users.email, emails))
				: Promise.resolve([]),
			nisns.length > 0
				? db
						.select({ nisn: studentProfiles.nisn })
						.from(studentProfiles)
						.where(inArray(studentProfiles.nisn, nisns))
				: Promise.resolve([]),
			db
				.select({ kode: majors.kode })
				.from(majors)
				.where(eq(majors.isActive, true))
		]);
		const dbEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));
		const dbNisns = new Set(existingNisnRows.map((r) => r.nisn).filter(Boolean) as string[]);
		const validMajors = new Set(activeMajors.map((m) => m.kode.toUpperCase()));

		const seenEmails = new Set<string>();
		const seenNisns = new Set<string>();
		const preview: ImportPreviewRow[] = rawRows.map((r) => {
			if (r.nisn && /e\+/i.test(r.nisn)) {
				return {
					...r,
					status: 'error',
					reason: 'NISN terbaca notasi ilmiah (E+). Format kolom sebagai Text (@).'
				};
			}

			const parsed = studentRowSchema.safeParse({
				nisn: r.nisn || undefined,
				nama: r.nama,
				email: r.email,
				kelas: r.kelas || undefined,
				jurusan: r.jurusan || undefined,
				jenisKelamin: r.jenisKelamin || undefined
			});
			if (!parsed.success) {
				return {
					...r,
					status: 'error',
					reason: parsed.error.issues[0]?.message ?? 'Format tidak valid'
				};
			}

			if (r.jurusan && !validMajors.has(r.jurusan)) {
				return {
					...r,
					status: 'error',
					reason: `Jurusan "${r.jurusan}" tidak ada di master data.`
				};
			}

			if (seenEmails.has(r.email) || (r.nisn && seenNisns.has(r.nisn))) {
				return { ...r, status: 'duplikat', reason: 'Duplikat di dalam file' };
			}
			seenEmails.add(r.email);
			if (r.nisn) seenNisns.add(r.nisn);

			if (dbEmails.has(r.email)) {
				return { ...r, status: 'duplikat', reason: 'Email sudah terdaftar di database' };
			}
			if (r.nisn && dbNisns.has(r.nisn)) {
				return { ...r, status: 'duplikat', reason: 'NISN sudah terdaftar di database' };
			}

			return { ...r, status: 'baru' };
		});

		return { preview };
	},

	commitImport: async ({ params, request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { error: 'Akses ditolak.' });
		}
		if (!uuidSchema.safeParse(params.id).success) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}

		const [batch] = await db
			.select()
			.from(schoolBatches)
			.where(eq(schoolBatches.id, params.id));
		if (!batch) {
			return fail(404, { error: 'Batch tidak ditemukan.' });
		}
		if (deriveBatchStatus(batch.tglMulai, batch.tglSelesai, batch.status) === 'Selesai') {
			return fail(400, { error: 'Batch yang sudah Selesai tidak dapat diimport siswa.' });
		}

		const fd = await request.formData();
		const payloadRaw = String(fd.get('rows') ?? '[]');
		let rows: ImportPreviewRow[] = [];
		try {
			rows = JSON.parse(payloadRaw) as ImportPreviewRow[];
		} catch {
			return fail(400, { error: 'Payload import tidak valid.' });
		}
		if (!Array.isArray(rows)) {
			return fail(400, { error: 'Payload import tidak valid.' });
		}

		const toInsert = rows.filter((r) => r && r.status === 'baru');
		if (toInsert.length === 0) {
			return fail(400, { error: 'Tidak ada baris baru untuk diimport.' });
		}
		if (toInsert.length > MAX_IMPORT_ROWS) {
			return fail(400, { error: `Maksimal ${MAX_IMPORT_ROWS} baris per import.` });
		}

		const validated: Array<{
			nisn: string | null;
			nama: string;
			email: string;
			kelas: string | null;
			jurusan: string | null;
			jenisKelamin: 'Laki-laki' | 'Perempuan' | null;
		}> = [];
		const seenEmails = new Set<string>();
		const seenNisns = new Set<string>();

		for (const item of toInsert) {
			const parsed = studentRowSchema.safeParse({
				nisn: item.nisn || undefined,
				nama: item.nama,
				email: item.email,
				kelas: item.kelas || undefined,
				jurusan: item.jurusan || undefined,
				jenisKelamin: item.jenisKelamin || undefined
			});
			if (!parsed.success) continue;
			const d = parsed.data;
			if (seenEmails.has(d.email) || (d.nisn && seenNisns.has(d.nisn))) continue;
			seenEmails.add(d.email);
			if (d.nisn) seenNisns.add(d.nisn);
			validated.push(d);
		}

		if (validated.length === 0) {
			return fail(400, { error: 'Tidak ada baris valid untuk diimport.' });
		}

		const emails = validated.map((v) => v.email);
		const nisns = validated.map((v) => v.nisn).filter(Boolean) as string[];
		const [existingUsers, existingNisns, activeMajors] = await Promise.all([
			db.select({ email: users.email }).from(users).where(inArray(users.email, emails)),
			nisns.length > 0
				? db
						.select({ nisn: studentProfiles.nisn })
						.from(studentProfiles)
						.where(inArray(studentProfiles.nisn, nisns))
				: Promise.resolve([]),
			db
				.select({ id: majors.id, kode: majors.kode })
				.from(majors)
				.where(eq(majors.isActive, true))
		]);

		const dbEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));
		const dbNisns = new Set(existingNisns.map((r) => r.nisn).filter(Boolean) as string[]);
		const majorMap = new Map(activeMajors.map((m) => [m.kode.toUpperCase(), m.id]));

		const ready = validated.filter((d) => {
			if (dbEmails.has(d.email)) return false;
			if (d.nisn && dbNisns.has(d.nisn)) return false;
			if (d.jurusan && !majorMap.has(d.jurusan)) return false;
			return true;
		});

		if (ready.length === 0) {
			return fail(400, { error: 'Semua baris sudah terdaftar atau jurusan tidak valid.' });
		}

		// Hash passwords before opening the DB transaction so Argon2 CPU work never holds a connection
		const prepared = await Promise.all(
			ready.map(async (d) => {
				const tempPassword = generateTempPassword();
				const passwordHash = await hashPassword(tempPassword);
				return {
					...d,
					majorId: d.jurusan ? (majorMap.get(d.jurusan) ?? null) : null,
					tempPassword,
					passwordHash
				};
			})
		);

		const credentials: Array<{ nama: string; email: string; tempPassword: string }> = [];

		try {
			await db.transaction(async (tx) => {
				for (const item of prepared) {
					const [newUser] = await tx
						.insert(users)
						.values({
							email: item.email,
							passwordHash: item.passwordHash,
							nama: item.nama,
							role: 'SISWA',
							isActive: true,
							mustChangePassword: true
						})
						.returning({ id: users.id });

					const [profile] = await tx
						.insert(studentProfiles)
						.values({
							userId: newUser.id,
							sekolahId: batch.schoolId,
							majorId: item.majorId,
							nisn: item.nisn,
							kelas: item.kelas,
							jenisKelamin: item.jenisKelamin
						})
						.returning({ id: studentProfiles.id });

					await tx.insert(pklPlacements).values({
						studentId: profile.id,
						batchId: batch.id,
						tglMulai: batch.tglMulai,
						tglSelesai: batch.tglSelesai,
						status: 'Aktif'
					});

					credentials.push({
						nama: item.nama,
						email: item.email,
						tempPassword: item.tempPassword
					});
				}
			});

			await logAudit(locals.user.id, 'import_xlsx', 'student_profiles', batch.id, {
				inserted: credentials.length,
				skipped: rows.length - credentials.length
			});

			return {
				success: true,
				message: `${credentials.length} siswa berhasil diimport.`,
				credentials
			};
		} catch (err) {
			const code =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (code === '23505') {
				return fail(409, { error: 'Sebagian email atau NISN sudah terdaftar. Muat ulang preview.' });
			}
			console.error('[batch.commitImport]', err);
			return fail(500, { error: 'Gagal menyimpan hasil import siswa.' });
		}
	}
};
