import ExcelJS from 'exceljs';
import { asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { majors } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user || locals.user.role !== 'ADMIN') {
		return new Response('Akses ditolak', { status: 403 });
	}

	const majorRows = await db
		.select({ kode: majors.kode })
		.from(majors)
		.where(eq(majors.isActive, true))
		.orderBy(asc(majors.kode));

	const wb = new ExcelJS.Workbook();
	const ws = wb.addWorksheet('Siswa');

	ws.columns = [
		{ header: 'nisn', key: 'nisn', width: 18, style: { numFmt: '@' } },
		{ header: 'nama_lengkap', key: 'nama_lengkap', width: 28 },
		{ header: 'email', key: 'email', width: 30 },
		{ header: 'kelas', key: 'kelas', width: 12 },
		{ header: 'jurusan', key: 'jurusan', width: 16 }
	];

	ws.addRow({
		nisn: '0012345678',
		nama_lengkap: 'Contoh Siswa',
		email: 'siswa@contoh.sch.id',
		kelas: 'XI',
		jurusan: majorRows[0]?.kode ?? ''
	});

	for (let r = 2; r <= 501; r++) {
		ws.getCell(`A${r}`).numFmt = '@';
		ws.getCell(`D${r}`).dataValidation = {
			type: 'list',
			allowBlank: true,
			formulae: ['"X,XI,XII,XIII"']
		};
	}

	if (majorRows.length > 0) {
		const formula = `"${majorRows.map((m) => m.kode).join(',')}"`;
		for (let r = 2; r <= 501; r++) {
			ws.getCell(`E${r}`).dataValidation = {
				type: 'list',
				allowBlank: true,
				formulae: [formula]
			};
		}
	}

	const buffer = await wb.xlsx.writeBuffer();
	return new Response(new Uint8Array(buffer), {
		headers: {
			'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'Content-Disposition': 'attachment; filename="template-siswa-pkl.xlsx"'
		}
	});
};
