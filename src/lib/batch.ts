const monthYearFmt = new Intl.DateTimeFormat('id-ID', {
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC'
});

const dateFmt = new Intl.DateTimeFormat('id-ID', {
	day: '2-digit',
	month: 'short',
	year: 'numeric',
	timeZone: 'UTC'
});

export function formatBatchLabel(tglMulai: string, catatanLabel?: string | null): string {
	const base = monthYearFmt.format(new Date(`${tglMulai}T00:00:00Z`));
	const note = catatanLabel?.trim();
	return note ? `${base} - ${note}` : base;
}

export function formatDateId(dateStr: string | null | undefined): string {
	if (!dateStr) return '—';
	return dateFmt.format(new Date(`${dateStr}T00:00:00Z`));
}

export type BatchStatus = 'Terjadwal' | 'Berjalan' | 'Selesai' | 'Batal';

export function deriveBatchStatus(
	tglMulai: string,
	tglSelesai: string,
	storedStatus?: BatchStatus | null,
	todayIso = new Date().toISOString().slice(0, 10)
): BatchStatus {
	if (storedStatus === 'Batal') return 'Batal';
	if (todayIso < tglMulai) return 'Terjadwal';
	if (todayIso > tglSelesai) return 'Selesai';
	return 'Berjalan';
}

export function batchYearFromDate(tglMulai: string): string {
	return tglMulai.slice(0, 4);
}
