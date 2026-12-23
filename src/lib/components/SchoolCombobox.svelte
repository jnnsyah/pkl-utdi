<script lang="ts">
	import { Search, Loader2, X } from 'lucide-svelte';
	import { Input } from '$lib/components/ui/index.js';

	export interface SelectedSchool {
		schoolId?: string;
		npsn: string | null;
		nama: string;
		kota: string;
		source: 'local' | 'api' | 'manual';
	}

	interface LookupResult {
		source: 'local' | 'api';
		id?: string;
		npsn: string | null;
		nama: string;
		kota?: string | null;
		subtitle?: string;
	}

	interface Props {
		selected?: SelectedSchool | null;
	}

	let { selected = $bindable(null) }: Props = $props();

	let query = $state('');
	let loading = $state(false);
	let selecting = $state(false);
	let results = $state<LookupResult[]>([]);
	let apiError = $state('');
	let manualMode = $state(false);
	let manualNama = $state('');
	let manualKota = $state('');
	let timer: ReturnType<typeof setTimeout> | undefined;

	function handleInput(value: string) {
		query = value;
		apiError = '';
		if (timer) clearTimeout(timer);

		const trimmed = value.trim();
		if (trimmed.length < 3) {
			results = [];
			loading = false;
			return;
		}

		loading = true;
		timer = setTimeout(async () => {
			try {
				const res = await fetch(`/api/schools/lookup?keyword=${encodeURIComponent(trimmed)}`);
				const payload = await res.json();
				results = payload.results ?? [];
				apiError = payload.apiError ?? '';
			} catch {
				results = [];
				apiError = 'Gagal mencari sekolah.';
			} finally {
				loading = false;
			}
		}, 300);
	}

	async function pickResult(item: LookupResult) {
		if (item.source === 'local') {
			selected = {
				schoolId: item.id,
				npsn: item.npsn,
				nama: item.nama,
				kota: item.kota ?? '',
				source: 'local'
			};
			results = [];
			query = '';
			return;
		}

		selecting = true;
		apiError = '';
		try {
			let kota = item.kota ?? '';
			let nama = item.nama;
			if (item.npsn) {
				const res = await fetch(`/api/schools/lookup?npsn=${encodeURIComponent(item.npsn)}`);
				const payload = await res.json();
				if (res.ok && payload.school) {
					nama = payload.school.nama || nama;
					kota = payload.school.kota || kota;
				}
			}
			selected = {
				npsn: item.npsn,
				nama,
				kota,
				source: 'api'
			};
			results = [];
			query = '';
		} catch {
			selected = { npsn: item.npsn, nama: item.nama, kota: '', source: 'api' };
			results = [];
		} finally {
			selecting = false;
		}
	}

	function clearSelection() {
		selected = null;
		manualMode = false;
		manualNama = '';
		manualKota = '';
		query = '';
		results = [];
	}

	function enableManual() {
		manualMode = true;
		selected = null;
		manualNama = query.trim();
		results = [];
	}
</script>

<div class="space-y-2">
	<span class="block text-xs font-medium text-zinc-700">Sekolah</span>

	{#if selected}
		<div class="flex items-start justify-between gap-3 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2.5">
			<div class="min-w-0">
				<div class="flex items-center gap-2">
					<p class="truncate text-xs font-medium text-zinc-900">{selected.nama}</p>
					{#if selected.source === 'local'}
						<span class="shrink-0 rounded bg-zinc-200/70 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
							Tersimpan
						</span>
					{/if}
				</div>
				<p class="mt-0.5 font-mono text-[11px] text-zinc-500">
					{[selected.npsn ? `NPSN ${selected.npsn}` : null, selected.kota || null]
						.filter(Boolean)
						.join(' · ') || 'Data sekolah dipilih'}
				</p>
			</div>
			<button
				type="button"
				onclick={clearSelection}
				aria-label="Ganti sekolah"
				class="rounded p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700"
			>
				<X class="h-3.5 w-3.5" strokeWidth={1.5} />
			</button>
		</div>

		<input type="hidden" name="schoolId" value={selected.schoolId ?? ''} />
		<input type="hidden" name="schoolNpsn" value={selected.npsn ?? ''} />
		<input type="hidden" name="schoolNama" value={selected.nama} />
		<input type="hidden" name="schoolKota" value={selected.kota} />
	{:else if manualMode}
		<div class="space-y-3 rounded-md border border-zinc-200 bg-zinc-50/70 p-3">
			<div class="flex items-center justify-between">
				<span class="text-[11px] font-medium text-zinc-600">Input manual (tanpa NPSN)</span>
				<button
					type="button"
					onclick={() => (manualMode = false)}
					class="text-[11px] text-zinc-500 underline underline-offset-2 hover:text-zinc-900"
				>
					Kembali cari
				</button>
			</div>
			<Input
				label="Nama Sekolah"
				name="schoolNama"
				placeholder="Nama lengkap sekolah"
				required
				bind:value={manualNama}
			/>
			<Input
				label="Kota / Kab."
				name="schoolKota"
				placeholder="Kota Yogyakarta"
				bind:value={manualKota}
			/>
			<input type="hidden" name="schoolId" value="" />
			<input type="hidden" name="schoolNpsn" value="" />
		</div>
	{:else}
		<div class="relative">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
				strokeWidth={1.5}
			/>
			<input
				type="text"
				value={query}
				oninput={(e) => handleInput(e.currentTarget.value)}
				placeholder="Ketik min. 3 huruf nama sekolah atau NPSN..."
				class="h-9 w-full rounded-md border border-zinc-200 bg-white pr-8 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 hover:border-zinc-300 focus:border-zinc-400 focus:outline-none"
			/>
			{#if loading || selecting}
				<Loader2
					class="absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-zinc-400"
					strokeWidth={1.5}
				/>
			{/if}
		</div>

		{#if apiError}
			<p class="text-[11px] text-amber-700">{apiError}</p>
		{/if}

		{#if query.trim().length >= 3 && !loading}
			<div class="overflow-hidden rounded-md border border-zinc-200 bg-white">
				{#if results.length > 0}
					<ul class="max-h-52 divide-y divide-zinc-100 overflow-y-auto">
						{#each results as item, i (`${item.source}-${item.id ?? item.npsn ?? item.nama}-${i}`)}
							<li>
								<button
									type="button"
									disabled={selecting}
									onclick={() => pickResult(item)}
									class="w-full px-3 py-2 text-left transition-colors hover:bg-zinc-50 disabled:opacity-50"
								>
									<div class="flex items-center justify-between gap-2">
										<span class="truncate text-xs font-medium text-zinc-900">{item.nama}</span>
										<div class="flex shrink-0 items-center gap-1.5">
											{#if item.source === 'local'}
												<span class="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
													Tersimpan
												</span>
											{/if}
											{#if item.npsn}
												<span class="font-mono text-[10px] text-zinc-500">{item.npsn}</span>
											{/if}
										</div>
									</div>
									{#if item.subtitle}
										<p class="mt-0.5 truncate text-[11px] text-zinc-500">{item.subtitle}</p>
									{/if}
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="px-3 py-3 text-xs text-zinc-500">Tidak ditemukan untuk "{query.trim()}".</p>
				{/if}

				<button
					type="button"
					onclick={enableManual}
					class="block w-full border-t border-zinc-200 bg-zinc-50 px-3 py-2 text-left text-[11px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
				>
					Input nama & kota manual
				</button>
			</div>
		{/if}
	{/if}
</div>
