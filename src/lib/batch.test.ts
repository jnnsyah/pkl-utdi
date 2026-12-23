import { describe, expect, it } from 'vitest';
import { formatBatchLabel, formatDateId, batchYearFromDate, deriveBatchStatus } from './batch';

describe('batch helpers', () => {
	it('formats batch label in UTC without timezone shift', () => {
		expect(formatBatchLabel('2026-05-04')).toBe('Mei 2026');
		expect(formatBatchLabel('2026-01-01')).toBe('Januari 2026');
		expect(formatBatchLabel('2026-05-04', 'TKJ')).toBe('Mei 2026 - TKJ');
		expect(formatBatchLabel('2026-05-04', '   ')).toBe('Mei 2026');
	});

	it('extracts year and formats date safely', () => {
		expect(batchYearFromDate('2026-11-15')).toBe('2026');
		expect(formatDateId(null)).toBe('—');
		expect(formatDateId('2026-05-04')).toContain('2026');
	});

	it('derives batch status from dates unless cancelled', () => {
		expect(deriveBatchStatus('2026-12-25', '2027-02-01', null, '2026-12-23')).toBe('Terjadwal');
		expect(deriveBatchStatus('2026-12-20', '2026-12-30', null, '2026-12-23')).toBe('Berjalan');
		expect(deriveBatchStatus('2026-12-23', '2026-12-23', null, '2026-12-23')).toBe('Berjalan');
		expect(deriveBatchStatus('2026-10-01', '2026-12-22', null, '2026-12-23')).toBe('Selesai');
		expect(deriveBatchStatus('2026-12-20', '2026-12-30', 'Batal', '2026-12-23')).toBe('Batal');
	});
});
