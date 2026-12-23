import { json } from '@sveltejs/kit';
import { asc, ilike, or } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { schools } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

const UPSTREAM = 'https://api-data-sekolah-indonesia.vercel.app/api/sekolah';

interface UpstreamListItem {
	npsn?: string;
	nama?: string;
	name?: string;
	bentukPendidikan?: string;
	statusSatuanPendidikan?: string;
	alamatJalan?: string;
	namaDesa?: string;
	namaKabupaten?: string;
}

export interface SchoolLookupItem {
	source: 'local' | 'api';
	id?: string;
	npsn: string | null;
	nama: string;
	kota?: string | null;
	subtitle?: string;
}

export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user || locals.user.role !== 'ADMIN') {
		return json({ error: 'Akses ditolak' }, { status: 403 });
	}

	const npsn = url.searchParams.get('npsn')?.trim() ?? '';
	const keyword = url.searchParams.get('keyword')?.trim() ?? '';

	if (npsn) {
		try {
			const res = await fetch(`${UPSTREAM}?npsn=${encodeURIComponent(npsn)}&case=title`, {
				signal: AbortSignal.timeout(8000)
			});
			if (!res.ok) {
				return json({ school: null }, { status: res.status });
			}
			const payload = (await res.json()) as {
				satuanPendidikan?: UpstreamListItem;
			};
			const s = payload.satuanPendidikan;
			if (!s) return json({ school: null });

			return json({
				school: {
					npsn: s.npsn ?? npsn,
					nama: s.nama ?? s.name ?? '',
					kota: s.namaKabupaten ?? ''
				}
			});
		} catch (err) {
			console.error('[schools.lookup.npsn]', err);
			return json({ error: 'Gagal menghubungi API data sekolah.' }, { status: 502 });
		}
	}

	if (keyword.length < 3) {
		return json({ results: [] });
	}

	const pattern = `%${keyword}%`;

	const [localRows, apiResults] = await Promise.all([
		(async () => {
			try {
				return await db
					.select({
						id: schools.id,
						npsn: schools.npsn,
						nama: schools.nama,
						kota: schools.kota
					})
					.from(schools)
					.where(or(ilike(schools.nama, pattern), ilike(schools.npsn, pattern)))
					.orderBy(asc(schools.nama))
					.limit(6);
			} catch (err) {
				console.error('[schools.lookup.db]', err);
				return [];
			}
		})(),
		(async (): Promise<{ items: SchoolLookupItem[]; error?: string }> => {
			try {
				const normalized = keyword
					.replace(/\bsmkn\b/gi, 'SMK Negeri')
					.replace(/\bsmks\b/gi, 'SMK');
				const smkQuery = /\bsmk\b/i.test(normalized) ? normalized : `SMK ${normalized}`;
				const res = await fetch(
					`${UPSTREAM}?keyword=${encodeURIComponent(smkQuery)}&case=title`,
					{ signal: AbortSignal.timeout(8000) }
				);
				if (!res.ok) return { items: [], error: `API Dapodik merespons ${res.status}.` };
				const payload = (await res.json()) as {
					data?: UpstreamListItem[];
					meta?: { total?: number };
				};
				const total = payload.meta?.total ?? 0;

				return {
					items: (payload.data ?? [])
						.filter((item) => item.bentukPendidikan?.toUpperCase() === 'SMK')
						.map((item) => ({
							source: 'api' as const,
							npsn: item.npsn ?? null,
							nama: item.nama ?? item.name ?? '',
							subtitle: [item.bentukPendidikan, item.statusSatuanPendidikan, item.namaDesa]
								.filter(Boolean)
								.join(' · ')
						})),
					error:
						total > 10
							? `Menampilkan 10 dari ${total} SMK. Ketik nama lebih spesifik (mis. nomor atau kecamatan).`
							: undefined
				};
			} catch (err) {
				console.error('[schools.lookup.keyword]', err);
				return { items: [], error: 'API Dapodik sedang tidak terjangkau.' };
			}
		})()
	]);

	const seenNpsn = new Set<string>();
	const results: SchoolLookupItem[] = [];

	for (const row of localRows) {
		if (row.npsn) seenNpsn.add(row.npsn);
		results.push({
			source: 'local',
			id: row.id,
			npsn: row.npsn,
			nama: row.nama,
			kota: row.kota,
			subtitle: row.kota ?? undefined
		});
	}

	for (const item of apiResults.items) {
		if (item.npsn) {
			if (seenNpsn.has(item.npsn)) continue;
			seenNpsn.add(item.npsn);
		}
		results.push(item);
	}

	return json({ results, apiError: apiResults.error });
};
