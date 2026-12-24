import { describe, expect, it } from 'vitest';
import {
	formatBatchLabel,
	formatDateId,
	batchYearFromDate,
	deriveBatchStatus,
	todayWibIso
} from './batch';

describe('batch helpers', () => {
	it('computes today in Asia/Jakarta (WIB) rather than UTC', () => {
		// 2026-12-23 20:00 UTC is already 2026-12-24 03:00 WIB
		expect(todayWibIso(new Date('2026-12-23T20:00:00Z'))).toBe('2026-12-24');
		// 2026-12-23 16:59 UTC is still 2026-12-23 23:59 WIB
		expect(todayWibIso(new Date('2026-12-23T16:59:59Z'))).toBe('2026-12-23');
	});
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

	it('derives batch status from dates unless cancelled or completed early', () => {
		expect(deriveBatchStatus('2026-12-25', '2027-02-01', null, '2026-12-23')).toBe('Terjadwal');
		expect(deriveBatchStatus('2026-12-20', '2026-12-30', null, '2026-12-23')).toBe('Berjalan');
		expect(deriveBatchStatus('2026-12-23', '2026-12-23', null, '2026-12-23')).toBe('Berjalan');
		expect(deriveBatchStatus('2026-10-01', '2026-12-22', null, '2026-12-23')).toBe('Selesai');
		expect(deriveBatchStatus('2026-12-20', '2026-12-30', 'Batal', '2026-12-23')).toBe('Batal');
		expect(deriveBatchStatus('2026-12-20', '2026-12-30', 'Selesai', '2026-12-23')).toBe('Selesai');
		expect(deriveBatchStatus('2026-12-25', '2027-02-01', 'Selesai', '2026-12-23')).toBe('Selesai');
	});
});
