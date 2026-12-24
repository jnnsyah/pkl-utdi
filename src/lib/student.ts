export const JENIS_KELAMIN_OPTIONS = ['Laki-laki', 'Perempuan'] as const;

export type JenisKelamin = (typeof JENIS_KELAMIN_OPTIONS)[number];

/**
 * Normalizes gender input from forms or Excel imports ('L', 'P', 'Laki-laki', 'Perempuan').
 * Returns null for empty values, or undefined for unrecognized values.
 */
export function normalizeJenisKelamin(value: string | null | undefined): JenisKelamin | null | undefined {
	const cleaned = value?.trim().toLowerCase().replace(/\s+/g, ' ') ?? '';
	if (!cleaned) return null;
	if (cleaned === 'l' || cleaned === 'laki-laki' || cleaned === 'laki laki') {
		return 'Laki-laki';
	}
	if (cleaned === 'p' || cleaned === 'perempuan') {
		return 'Perempuan';
	}
	return undefined;
}
