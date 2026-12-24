import ExcelJS from 'exceljs';
import { z } from 'zod';

export const credentialItemSchema = z.object({
	nama: z.string().trim().min(1).max(150),
	email: z.string().trim().toLowerCase().email(),
	tempPassword: z.string().min(1).max(128)
});

export const credentialsPayloadSchema = z.object({
	credentials: z.array(credentialItemSchema).min(1).max(500)
});

export type CredentialItem = z.infer<typeof credentialItemSchema>;

function neutralizeFormula(value: string): string {
	return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export async function buildCredentialsWorkbook(credentials: CredentialItem[]): Promise<Uint8Array> {
	const wb = new ExcelJS.Workbook();
	const ws = wb.addWorksheet('Kredensial');

	ws.columns = [
		{ header: 'nama', key: 'nama', width: 28 },
		{ header: 'email', key: 'email', width: 32 },
		{ header: 'password_sementara', key: 'password_sementara', width: 22 }
	];

	for (const item of credentials) {
		ws.addRow({
			nama: neutralizeFormula(item.nama),
			email: neutralizeFormula(item.email),
			password_sementara: neutralizeFormula(item.tempPassword)
		});
	}

	ws.getRow(1).font = { bold: true };

	const buffer = await wb.xlsx.writeBuffer();
	return new Uint8Array(buffer);
}
