import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, generateSessionToken } from './auth.js';
import { isHttpsApp } from './env.js';

describe('auth helpers', () => {
	it('hashes and verifies a password', async () => {
		const hashed = await hashPassword('secret-1234');
		expect(hashed).not.toBe('secret-1234');
		expect(await verifyPassword(hashed, 'secret-1234')).toBe(true);
		expect(await verifyPassword(hashed, 'wrong-pass')).toBe(false);
	});

	it('returns false for malformed password hashes', async () => {
		expect(await verifyPassword('not-a-valid-hash', 'anything')).toBe(false);
	});

	it('generates unique 64-char hex session tokens', () => {
		const t1 = generateSessionToken();
		const t2 = generateSessionToken();
		expect(t1).toHaveLength(64);
		expect(t2).toHaveLength(64);
		expect(t1).not.toBe(t2);
	});

	it('detects https app URL from PUBLIC_APP_URL', () => {
		const prev = process.env.PUBLIC_APP_URL;
		process.env.PUBLIC_APP_URL = 'http://localhost:5173';
		expect(isHttpsApp()).toBe(false);
		process.env.PUBLIC_APP_URL = 'https://pkl.utdi.ac.id';
		expect(isHttpsApp()).toBe(true);
		process.env.PUBLIC_APP_URL = prev;
	});
});
