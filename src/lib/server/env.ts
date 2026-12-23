import { resolve } from 'node:path';

export function ensureEnvLoaded() {
	if (
		!process.env.DATABASE_URL ||
		!process.env.GOOGLE_CLIENT_ID ||
		!process.env.SMTP_USER ||
		!process.env.SMTP_PASS
	) {
		try {
			process.loadEnvFile(resolve(import.meta.dirname, '../../../.env'));
		} catch {
			// Ignore when .env is absent (e.g. production container env vars)
		}
	}
}

export function isHttpsApp(): boolean {
	ensureEnvLoaded();
	return process.env.PUBLIC_APP_URL?.startsWith('https://') ?? false;
}
