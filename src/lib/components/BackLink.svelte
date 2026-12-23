<script lang="ts" module>
	const originByPath = new Map<string, string>();

	const LABELS: Array<[string, string]> = [
		['/', 'Ringkasan'],
		['/batch', 'Batch'],
		['/siswa', 'Siswa'],
		['/sekolah', 'Sekolah'],
		['/jurusan', 'Jurusan'],
		['/profil', 'Profil']
	];

	function pathOnly(href: string): string {
		const idx = href.indexOf('?');
		return idx === -1 ? href : href.slice(0, idx);
	}

	function labelFor(href: string, fallbackLabel: string): string {
		const p = pathOnly(href);
		if (p === '/') return 'Ringkasan';
		for (const [prefix, label] of LABELS) {
			if (prefix !== '/' && (p === prefix || p.startsWith(`${prefix}/`))) {
				return label;
			}
		}
		return fallbackLabel;
	}
</script>

<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { ArrowLeft } from 'lucide-svelte';

	let {
		fallback,
		fallbackLabel
	}: {
		fallback: string;
		fallbackLabel: string;
	} = $props();

	let currentOrigin = $state<string | undefined>(undefined);

	afterNavigate(({ from, to, type }) => {
		if (!to) return;
		const toPath = to.url.pathname;

		if (from && from.url.origin === to.url.origin && from.url.pathname !== toPath) {
			const fromPath = from.url.pathname;
			const fromHref = from.url.pathname + from.url.search;
			const prevOriginOfFrom = originByPath.get(fromPath);

			if (type !== 'popstate') {
				if (prevOriginOfFrom && pathOnly(prevOriginOfFrom) === toPath) {
					originByPath.delete(fromPath);
				} else {
					originByPath.set(toPath, fromHref);
				}
			}
		}

		currentOrigin = originByPath.get(toPath);
	});

	const href = $derived(currentOrigin ?? fallback);
	const label = $derived(labelFor(href, fallbackLabel));
</script>

<a
	{href}
	class="inline-flex items-center gap-1.5 text-xs text-zinc-500 transition-colors hover:text-zinc-900"
>
	<ArrowLeft class="h-3.5 w-3.5" strokeWidth={1.5} />
	Kembali ke {label}
</a>
