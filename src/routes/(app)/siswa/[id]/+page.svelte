<script lang="ts">
	import { ArrowLeft, ArrowUpRight } from 'lucide-svelte';
	import { Badge, StatusDot } from '$lib/components/ui/index.js';
	import { formatDateId } from '$lib/batch';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function toneForStatus(status: string): 'success' | 'danger' | 'neutral' {
		if (status === 'Aktif' || status === 'Berjalan') return 'success';
		if (status === 'Ditarik' || status === 'Batal') return 'danger';
		return 'neutral';
	}
</script>

<svelte:head>
	<title>{data.student.nama} — Siswa — PKL-Hub</title>
</svelte:head>

<div class="max-w-3xl space-y-6">
	<div>
		<a
			href="/siswa"
			class="inline-flex items-center gap-1.5 text-xs text-zinc-500 transition-colors hover:text-zinc-900"
		>
			<ArrowLeft class="h-3.5 w-3.5" strokeWidth={1.5} />
			Kembali ke Siswa
		</a>
	</div>

	<div data-page-header class="border-b border-zinc-200 pb-5">
		<h1 class="text-xl font-semibold tracking-tight text-zinc-900">{data.student.nama}</h1>
		<div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
			<span>{data.student.email}</span>
			<span class="text-zinc-300">·</span>
			<a
				href="/sekolah/{data.student.schoolId}"
				class="text-zinc-700 hover:underline underline-offset-2"
			>
				{data.student.schoolNama}
			</a>
			{#if data.student.nisn}
				<span class="text-zinc-300">·</span>
				<span class="font-mono text-zinc-600 tabular-nums">NISN {data.student.nisn}</span>
			{/if}
		</div>

		<div class="mt-3 flex flex-wrap items-center gap-1.5">
			{#if data.student.kelas}
				<Badge>Kelas {data.student.kelas}</Badge>
			{/if}
			{#if data.student.jurusanKode}
				<Badge mono>{data.student.jurusanKode}</Badge>
			{/if}
		</div>
	</div>

	<section class="space-y-3">
		<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Riwayat Penempatan</h2>
		<div class="space-y-2">
			{#each data.placements as p (p.id)}
				<a
					href="/batch/{p.batchId}"
					class="group flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3 transition-colors hover:border-zinc-300 hover:bg-zinc-50/60"
				>
					<div>
						<div class="inline-flex items-center gap-1 text-xs font-medium text-zinc-900">
							<span>{p.batchLabel}</span>
							<ArrowUpRight class="h-3 w-3 text-zinc-400" strokeWidth={1.5} />
						</div>
						<p class="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums">
							{formatDateId(p.tglMulai)} – {formatDateId(p.tglSelesai)}
						</p>
					</div>
					<StatusDot tone={toneForStatus(p.status)} label={p.status} />
				</a>
			{/each}
		</div>
	</section>
</div>
