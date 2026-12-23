import { randomBytes } from 'node:crypto';

export function generateTempPassword(length = 12): string {
	return randomBytes(length).toString('base64url').slice(0, length);
}

export function sanitizeCsvCell(value: string): string {
	if (/^[=+\-@\t\r]/.test(value)) {
		return `'${value}`;
	}
	return value;
}
