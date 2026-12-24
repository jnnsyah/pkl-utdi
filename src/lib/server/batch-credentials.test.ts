import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildCredentialsWorkbook, credentialsPayloadSchema } from './batch-credentials';

describe('batch-credentials', () => {
	it('builds an xlsx workbook with neutralized formula prefixes', async () => {
		const bytes = await buildCredentialsWorkbook([
			{ nama: '=SUM(A1)', email: 'siswa@sch.id', tempPassword: 'Pass123!' }
		]);

		const wb = new ExcelJS.Workbook();
		await wb.xlsx.load(bytes.slice().buffer);
		const ws = wb.getWorksheet('Kredensial');

		expect(ws).toBeDefined();
		expect(ws?.getRow(1).values).toEqual([undefined, 'nama', 'email', 'password_sementara']);
		expect(ws?.getRow(2).values).toEqual([undefined, "'=SUM(A1)", 'siswa@sch.id', 'Pass123!']);
	});

	it('validates credentials payload bounds and email format', () => {
		expect(credentialsPayloadSchema.safeParse({ credentials: [] }).success).toBe(false);
		expect(
			credentialsPayloadSchema.safeParse({
				credentials: [{ nama: 'Ani', email: 'ANI@SCH.ID', tempPassword: 'secret' }]
			})
		).toMatchObject({
			success: true,
			data: { credentials: [{ nama: 'Ani', email: 'ani@sch.id', tempPassword: 'secret' }] }
		});
	});
});
