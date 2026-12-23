<script lang="ts">
	import { Search, ArrowUpRight } from 'lucide-svelte';
	import { Button, EmptyState } from '$lib/components/ui/index.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let search = $state('');

	const filteredSchools = $derived.by(() => {
		const q = search.trim().toLowerCase();
		if (!q) return data.schools;
		return data.schools.filter(
			(s) =>
				s.nama.toLowerCase().includes(q) ||
				(s.npsn ?? '').toLowerCase().includes(q) ||
				(s.kota ?? '').toLowerCase().includes(q)
		);
	});
</script>

<svelte:head>
	<title>Sekolah — PKL-Hub</title>
</svelte:head>

<div class="space-y-5">
	<!-- Page Header -->
	<div data-page-header>
		<h1 class="text-xl font-semibold tracking-tight text-zinc-900">Sekolah</h1>
		<p class="mt-0.5 text-xs text-zinc-500">
			Direktori sekolah mitra yang otomatis tersimpan saat pengajuan batch dibuat.
		</p>
	</div>

	<!-- Toolbar -->
	<div class="flex items-center justify-between gap-3">
		<div class="relative w-full max-w-xs">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
				strokeWidth={1.5}
			/>
			<input
				type="text"
				bind:value={search}
				placeholder="Cari nama, NPSN, atau kota..."
				class="h-8 w-full rounded-md border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 hover:border-zinc-300 focus:border-zinc-400 focus:outline-none"
			/>
		</div>
		<span class="shrink-0 font-mono text-xs text-zinc-500 tabular-nums">
			{filteredSchools.length} sekolah
		</span>
	</div>

	<!-- Table -->
	{#if filteredSchools.length === 0}
		<EmptyState
			message={search.trim()
				? 'Tidak ada sekolah yang cocok dengan pencarian.'
				: 'Belum ada sekolah. Sekolah otomatis ditambahkan saat membuat batch.'}
		>
			{#snippet action()}
				{#if !search.trim()}
					<a href="/batch">
						<Button type="button" variant="outline" size="sm">Buat Batch</Button>
					</a>
				{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
			<div class="overflow-x-auto">
				<table class="w-full text-left text-xs">
					<thead class="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500">
						<tr>
							<th class="px-4 py-2.5 font-medium">Sekolah</th>
							<th class="px-4 py-2.5 font-medium">NPSN</th>
							<th class="px-4 py-2.5 font-medium">Kota</th>
							<th class="px-4 py-2.5 text-right font-medium">Batch</th>
							<th class="px-4 py-2.5 text-right font-medium">Siswa</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-zinc-100">
						{#each filteredSchools as school (school.id)}
							<tr class="h-11 transition-colors hover:bg-zinc-50/70">
								<td class="px-4 py-2 font-medium text-zinc-900">
									<a
										href="/sekolah/{school.id}"
										class="group inline-flex items-center gap-1 hover:text-zinc-700"
									>
										<span>{school.nama}</span>
										<ArrowUpRight
											class="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
											strokeWidth={1.5}
										/>
									</a>
								</td>
								<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
									{school.npsn ?? '—'}
								</td>
								<td class="px-4 py-2 text-zinc-600">{school.kota ?? '—'}</td>
								<td class="px-4 py-2 text-right font-mono text-zinc-900 tabular-nums">
									{school.batchCount}
								</td>
								<td class="px-4 py-2 text-right font-mono text-zinc-900 tabular-nums">
									{school.studentCount}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>
