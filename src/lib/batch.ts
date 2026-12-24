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

const wibDateFmt = new Intl.DateTimeFormat('en-CA', {
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	timeZone: 'Asia/Jakarta'
});

export function todayWibIso(date: Date = new Date()): string {
	return wibDateFmt.format(date);
}

export type BatchStatus = 'Terjadwal' | 'Berjalan' | 'Selesai' | 'Batal';

export function deriveBatchStatus(
	tglMulai: string,
	tglSelesai: string,
	storedStatus?: BatchStatus | null,
	todayIso = todayWibIso()
): BatchStatus {
	if (storedStatus === 'Batal') return 'Batal';
	if (storedStatus === 'Selesai') return 'Selesai';
	if (todayIso < tglMulai) return 'Terjadwal';
	if (todayIso > tglSelesai) return 'Selesai';
	return 'Berjalan';
}

export function batchYearFromDate(tglMulai: string): string {
	return tglMulai.slice(0, 4);
}

const DAY_MS = 86_400_000;

export function daysBetweenIso(fromIso: string, toIso: string): number {
	return Math.round(
		(Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS
	);
}

export function formatDurationMonths(
	tglMulai: string | null | undefined,
	tglSelesai: string | null | undefined
): string {
	if (!tglMulai || !tglSelesai) return '—';
	const days = daysBetweenIso(tglMulai, tglSelesai) + 1;
	if (!Number.isFinite(days) || days <= 0) return '—';
	if (days < 28) return `${days} hari`;
	const months = Math.round(days / 30.4375);
	return `${months} bulan`;
}
