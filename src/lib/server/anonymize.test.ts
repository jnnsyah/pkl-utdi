import { describe, it, expect } from 'vitest';
import { buildAnonymizedEmail, checkAnonymizeEligibility } from './anonymize.js';

describe('anonymize helpers', () => {
	it('builds deterministic unique anonymized email from userId', () => {
		const id = '123e4567-e89b-12d3-a456-426614174000';
		expect(buildAnonymizedEmail(id)).toBe(`anon-${id}@anonymized.local`);
	});

	it('rejects students with no placements', () => {
		const res = checkAnonymizeEligibility([]);
		expect(res.eligible).toBe(false);
	});

	it('rejects students with any active placement', () => {
		const res = checkAnonymizeEligibility([
			{ status: 'Selesai', isAnonymized: false },
			{ status: 'Aktif', isAnonymized: false }
		]);
		expect(res.eligible).toBe(false);
		expect(res.reason).toContain('Aktif');
	});

	it('rejects students whose placements are already anonymized', () => {
		const res = checkAnonymizeEligibility([
			{ status: 'Selesai', isAnonymized: true },
			{ status: 'Ditarik', isAnonymized: true }
		]);
		expect(res.eligible).toBe(false);
		expect(res.reason).toContain('sudah dianonimkan');
	});

	it('allows non-active students with at least one non-anonymized placement', () => {
		const res = checkAnonymizeEligibility([
			{ status: 'Selesai', isAnonymized: false },
			{ status: 'Ditarik', isAnonymized: false }
		]);
		expect(res.eligible).toBe(true);
	});
});
