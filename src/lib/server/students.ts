import { randomBytes } from 'node:crypto';

export function generateTempPassword(length = 12): string {
	return randomBytes(length).toString('base64url').slice(0, length);
}
