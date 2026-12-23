<script lang="ts">
	import { StatusDot } from '$lib/components/ui/index.js';
	import { formatDateId } from '$lib/batch';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function formatRemaining(days: number): { text: string; urgent: boolean } {
		if (days < 0) return { text: `Lewat ${Math.abs(days)} hari`, urgent: true };
		if (days === 0) return { text: 'Berakhir hari ini', urgent: true };
		return { text: `${days} hari lagi`, urgent: days <= 7 };
	}
</script>

<svelte:head>
	<title>Ringkasan — PKL-Hub</title>
</svelte:head>

<div class="space-y-6">
	<!-- Page Title -->
	<div data-page-header>
		<h1 class="text-xl font-semibold tracking-tight text-zinc-900">Ringkasan</h1>
		<p class="mt-0.5 text-xs text-zinc-500">
			{data.isAdmin
				? 'Status siswa aktif, batch berjalan, dan batch terjadwal.'
				: 'Pantauan gelombang PKL yang sedang berjalan.'}
		</p>
	</div>

	<!-- Strip Statistik -->
	<div
		class="grid grid-cols-2 divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white sm:divide-x sm:divide-y-0 {data.isAdmin
			? 'sm:grid-cols-4'
			: 'sm:grid-cols-3'}"
	>
		<div class="p-4">
			<p class="text-xs font-medium text-zinc-500">Siswa Aktif</p>
			<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
				{data.stats.activeStudents}
			</p>
		</div>

		<div class="p-4">
			<p class="text-xs font-medium text-zinc-500">Batch Berjalan</p>
			<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
				{data.stats.runningBatches}
			</p>
		</div>

		<div class="p-4">
			<p class="text-xs font-medium text-zinc-500">
				{data.isAdmin ? 'Batch Terjadwal' : 'Sekolah Berjalan'}
			</p>
			<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
				{data.isAdmin ? data.stats.scheduledBatches : data.stats.totalSchools}
			</p>
		</div>

		{#if data.isAdmin}
			<div class="p-4">
				<p class="text-xs font-medium text-zinc-500">Total Sekolah</p>
				<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
					{data.stats.totalSchools}
				</p>
			</div>
		{/if}
	</div>

	<!-- Rincian Siswa Aktif per Sekolah (jika ada data) -->
	{#if data.schoolBreakdown.length > 0}
		<div class="rounded-lg border border-zinc-200 bg-white">
			<div class="border-b border-zinc-200 px-4 py-2.5">
				<h2 class="text-xs font-semibold text-zinc-900">Siswa Aktif per Sekolah</h2>
			</div>
			<ul class="divide-y divide-zinc-100">
				{#each data.schoolBreakdown as row (row.schoolId)}
					<li class="flex items-center justify-between px-4 py-2 text-xs">
						<span class="truncate font-medium text-zinc-700">{row.schoolNama}</span>
						<span class="font-mono font-medium text-zinc-900 tabular-nums">{row.count}</span>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	<!-- Tabel Batch Berjalan -->
	<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
		<div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
			<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Batch Berjalan</h2>
			<span class="font-mono text-xs text-zinc-500 tabular-nums">
				{data.runningBatches.length} batch
			</span>
		</div>

		{#if data.runningBatches.length === 0}
			<div class="px-4 py-10 text-center text-xs text-zinc-500">
				Belum ada gelombang PKL yang berstatus berjalan.
			</div>
		{:else}
			<div class="overflow-x-auto">
				<table class="w-full text-left text-xs">
					<thead class="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500">
						<tr>
							<th class="px-4 py-2.5 font-medium">Sekolah</th>
							<th class="px-4 py-2.5 font-medium">Gelombang</th>
							<th class="px-4 py-2.5 font-medium">Periode</th>
							<th class="px-4 py-2.5 font-medium">Sisa Hari</th>
							<th class="px-4 py-2.5 text-right font-medium">Siswa Aktif</th>
							<th class="px-4 py-2.5 font-medium">Status</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-zinc-100">
						{#each data.runningBatches as batch (batch.id)}
							{@const remaining = formatRemaining(batch.sisaHari)}
							<tr class="h-11 transition-colors hover:bg-zinc-50/70">
								<td class="px-4 py-2 font-medium text-zinc-900">
									<div>{batch.schoolNama}</div>
									{#if batch.schoolKota}
										<div class="text-[11px] font-normal text-zinc-500">{batch.schoolKota}</div>
									{/if}
								</td>
								<td class="px-4 py-2 text-zinc-700">{batch.label}</td>
								<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
									{formatDateId(batch.tglMulai)} – {formatDateId(batch.tglSelesai)}
								</td>
								<td
									class="px-4 py-2 font-mono text-xs tabular-nums {remaining.urgent
										? 'font-medium text-amber-700'
										: 'text-zinc-600'}"
								>
									{remaining.text}
								</td>
								<td class="px-4 py-2 text-right font-mono font-medium text-zinc-900 tabular-nums">
									{batch.activeStudents}
								</td>
								<td class="px-4 py-2">
									<StatusDot tone="success" label="Berjalan" />
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>

	<!-- Tabel Batch Terjadwal (khusus Admin) -->
	{#if data.isAdmin}
		<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
			<div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
				<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Batch Terjadwal</h2>
				<span class="font-mono text-xs text-zinc-500 tabular-nums">
					{data.scheduledBatches.length} batch
				</span>
			</div>

			{#if data.scheduledBatches.length === 0}
				<div class="px-4 py-10 text-center text-xs text-zinc-500">
					Belum ada batch yang dijadwalkan.
				</div>
			{:else}
				<div class="overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead class="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500">
							<tr>
								<th class="px-4 py-2.5 font-medium">Sekolah</th>
								<th class="px-4 py-2.5 font-medium">Gelombang</th>
								<th class="px-4 py-2.5 font-medium">Periode</th>
								<th class="px-4 py-2.5 text-right font-medium">Siswa</th>
								<th class="px-4 py-2.5 font-medium">Status</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-zinc-100">
							{#each data.scheduledBatches as batch (batch.id)}
								<tr class="h-11 transition-colors hover:bg-zinc-50/70">
									<td class="px-4 py-2 font-medium text-zinc-900">{batch.schoolNama}</td>
									<td class="px-4 py-2 text-zinc-700">{batch.label}</td>
									<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
										{formatDateId(batch.tglMulai)} – {formatDateId(batch.tglSelesai)}
									</td>
									<td class="px-4 py-2 text-right font-mono text-zinc-900 tabular-nums">
										{batch.studentCount}
									</td>
									<td class="px-4 py-2">
										<StatusDot tone="warning" label="Terjadwal" />
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
	{/if}
</div>
