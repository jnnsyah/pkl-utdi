import { describe, expect, it } from 'vitest';
import { getMainNav, getSystemNav, searchMenus } from './navigation';

describe('navigation & menu search', () => {
	it('returns role-appropriate nav items', () => {
		expect(getMainNav('ADMIN').map((i) => i.href)).toContain('/sekolah');
		expect(getMainNav('MENTOR').map((i) => i.href)).not.toContain('/sekolah');
		expect(getSystemNav('ADMIN').length).toBeGreaterThan(0);
		expect(getSystemNav('MENTOR')).toEqual([]);
	});

	it('requires at least 2 characters to search menus', () => {
		expect(searchMenus('', 'ADMIN')).toEqual([]);
		expect(searchMenus('s', 'ADMIN')).toEqual([]);
	});

	it('matches menu labels and keywords while respecting role and excluding soon items', () => {
		const adminSekolah = searchMenus('seko', 'ADMIN');
		expect(adminSekolah.map((i) => i.href)).toContain('/sekolah');

		// Mentor cannot access admin-only /sekolah
		expect(searchMenus('seko', 'MENTOR')).toEqual([]);

		// Keyword match (dashboard -> Ringkasan)
		expect(searchMenus('dash', 'MENTOR').map((i) => i.href)).toContain('/');

		// Profile menu is searchable
		expect(searchMenus('prof', 'MENTOR').map((i) => i.href)).toContain('/profil');

		// Soon items (Audit Log) are excluded
		expect(searchMenus('audit', 'ADMIN')).toEqual([]);
	});
});
