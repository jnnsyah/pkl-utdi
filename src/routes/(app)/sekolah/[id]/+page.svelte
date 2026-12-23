<script lang="ts">
	import { ArrowLeft, ArrowUpDown, ArrowUpRight, Users } from 'lucide-svelte';
	import { StatusDot } from '$lib/components/ui/index.js';
	import { formatDateId } from '$lib/batch';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let sortNewestFirst = $state(true);

	const groupedBatches = $derived.by(() => {
		const ordered = sortNewestFirst ? data.batches : [...data.batches].reverse();
		const map = new Map<string, typeof ordered>();
		for (const b of ordered) {
			const list = map.get(b.year) ?? [];
			list.push(b);
			map.set(b.year, list);
		}
		return Array.from(map.entries());
	});

	function toneForStatus(
		status: PageData['batches'][number]['status']
	): 'success' | 'warning' | 'danger' | 'neutral' {
		if (status === 'Berjalan') return 'success';
		if (status === 'Terjadwal') return 'warning';
		if (status === 'Batal') return 'danger';
		return 'neutral';
	}

	function dotColorForStatus(status: PageData['batches'][number]['status']): string {
		if (status === 'Berjalan') return 'bg-emerald-400';
		if (status === 'Terjadwal') return 'bg-amber-400';
		if (status === 'Batal') return 'bg-rose-400';
		return 'bg-zinc-300';
	}
</script>

<svelte:head>
	<title>{data.school.nama} — Sekolah — PKL-Hub</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<a
			href="/sekolah"
			class="inline-flex items-center gap-1.5 text-xs text-zinc-500 transition-colors hover:text-zinc-900"
		>
			<ArrowLeft class="h-3.5 w-3.5" strokeWidth={1.5} />
			Kembali ke Sekolah
		</a>
	</div>

	<div data-page-header class="border-b border-zinc-200 pb-5">
		<h1 class="text-xl font-semibold tracking-tight text-zinc-900">{data.school.nama}</h1>
		<div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
			<span>{data.school.kota ?? 'Kota belum diisi'}</span>
			{#if data.school.npsn}
				<span class="text-zinc-300">·</span>
				<span class="font-mono text-zinc-600 tabular-nums">NPSN {data.school.npsn}</span>
			{/if}
		</div>

		{#if data.majors.length > 0}
			<div class="mt-3 flex flex-wrap items-center gap-1.5">
				<span class="mr-1 text-[11px] text-zinc-500">Jurusan pernah dikirim:</span>
				{#each data.majors as major (major.id)}
					<span
						title={major.nama}
						class="rounded border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-700"
					>
						{major.kode}
					</span>
				{/each}
			</div>
		{/if}
	</div>

	<section class="space-y-4">
		<div class="flex items-center justify-between">
			<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Riwayat PKL</h2>
			{#if data.batches.length > 1}
				<button
					type="button"
					onclick={() => (sortNewestFirst = !sortNewestFirst)}
					class="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-900"
				>
					<ArrowUpDown class="h-3 w-3" strokeWidth={1.5} />
					{sortNewestFirst ? 'Terbaru dulu' : 'Terlama dulu'}
				</button>
			{/if}
		</div>

		{#if data.batches.length === 0}
			<div class="rounded-lg border border-zinc-200 bg-white px-4 py-10 text-center text-xs text-zinc-500">
				Belum ada riwayat PKL untuk sekolah ini.
			</div>
		{:else}
			<div class="space-y-6">
				{#each groupedBatches as [year, items] (year)}
					<div class="space-y-3">
						<div class="font-mono text-xs font-semibold text-zinc-500 tabular-nums">{year}</div>
						<div class="relative space-y-3 pl-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-zinc-200">
							{#each items as batch (batch.id)}
								<a
									href="/batch/{batch.id}"
									class="group relative block rounded-lg border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 hover:bg-zinc-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
								>
									<span
										class="absolute top-5 -left-[20px] h-2.5 w-2.5 rounded-full ring-4 ring-[#fafafa] {dotColorForStatus(
											batch.status
										)}"
										aria-hidden="true"
									></span>

									<div class="flex flex-wrap items-start justify-between gap-2">
										<div>
											<div class="inline-flex items-center gap-1 text-sm font-semibold text-zinc-900">
												<span>{batch.label}</span>
												<ArrowUpRight
													class="h-3.5 w-3.5 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-700"
													strokeWidth={1.5}
												/>
											</div>
											<p class="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums">
												{formatDateId(batch.tglMulai)} – {formatDateId(batch.tglSelesai)}
											</p>
										</div>
										<StatusDot tone={toneForStatus(batch.status)} label={batch.status} />
									</div>

									<div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
										<span class="inline-flex items-center gap-1">
											<Users class="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
											Siswa: <strong class="font-mono font-medium text-zinc-900 tabular-nums">{batch.studentCount}</strong>
										</span>
									</div>

									{#if batch.catatanEvaluasi}
										<div class="mt-3 rounded-md border border-zinc-200/80 bg-[#fafafa] px-3 py-2">
											<p class="text-[11px] font-medium text-zinc-500">Catatan Evaluasi Internal</p>
											<p class="mt-0.5 text-xs text-zinc-700">{batch.catatanEvaluasi}</p>
										</div>
									{/if}
								</a>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</section>
</div>
