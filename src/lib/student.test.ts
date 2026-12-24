import { describe, it, expect } from 'vitest';
import { normalizeJenisKelamin } from './student.js';

describe('normalizeJenisKelamin', () => {
	it('returns null for empty inputs', () => {
		expect(normalizeJenisKelamin(undefined)).toBeNull();
		expect(normalizeJenisKelamin(null)).toBeNull();
		expect(normalizeJenisKelamin('   ')).toBeNull();
	});

	it('normalizes L and Laki-laki variants', () => {
		expect(normalizeJenisKelamin('L')).toBe('Laki-laki');
		expect(normalizeJenisKelamin('l')).toBe('Laki-laki');
		expect(normalizeJenisKelamin('Laki-laki')).toBe('Laki-laki');
		expect(normalizeJenisKelamin('laki  laki')).toBe('Laki-laki');
	});

	it('normalizes P and Perempuan variants', () => {
		expect(normalizeJenisKelamin('P')).toBe('Perempuan');
		expect(normalizeJenisKelamin('p')).toBe('Perempuan');
		expect(normalizeJenisKelamin('Perempuan')).toBe('Perempuan');
		expect(normalizeJenisKelamin(' perempuan ')).toBe('Perempuan');
	});

	it('returns undefined for invalid values', () => {
		expect(normalizeJenisKelamin('Lainnya')).toBeUndefined();
		expect(normalizeJenisKelamin('X')).toBeUndefined();
	});
});
