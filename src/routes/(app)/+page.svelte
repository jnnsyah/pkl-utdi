<script lang="ts">
	import { StatusDot } from '$lib/components/ui/index.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function formatDate(dateStr: string | null): string {
		if (!dateStr) return '—';
		const d = new Date(dateStr + 'T00:00:00');
		return new Intl.DateTimeFormat('id-ID', {
			day: '2-digit',
			month: 'short',
			year: 'numeric'
		}).format(d);
	}

	function formatRemaining(days: number | null): { text: string; urgent: boolean } {
		if (days === null) return { text: '—', urgent: false };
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
				? 'Status siswa aktif, gelombang berjalan, dan pengajuan sekolah.'
				: 'Pantauan gelombang PKL yang sedang berjalan.'}
		</p>
	</div>

	<!-- Strip Statistik 4 Kolom -->
	<div
		class="grid grid-cols-2 divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0"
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
				{data.isAdmin ? 'Menunggu Keputusan' : 'Sekolah Berjalan'}
			</p>
			<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
				{data.isAdmin ? data.stats.pendingBatches : data.stats.totalSchools}
			</p>
		</div>

		<div class="p-4">
			<p class="text-xs font-medium text-zinc-500">
				{data.isAdmin ? 'Total Sekolah' : 'Track Aktif'}
			</p>
			<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
				{data.isAdmin ? data.stats.totalSchools : data.trackBreakdown.length}
			</p>
		</div>
	</div>

	<!-- Rincian Siswa Aktif per Sekolah / Track (jika ada data) -->
	{#if data.schoolBreakdown.length > 0 || data.trackBreakdown.length > 0}
		<div class="grid gap-4 md:grid-cols-2">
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

			{#if data.trackBreakdown.length > 0}
				<div class="rounded-lg border border-zinc-200 bg-white">
					<div class="border-b border-zinc-200 px-4 py-2.5">
						<h2 class="text-xs font-semibold text-zinc-900">Siswa Aktif per Track</h2>
					</div>
					<ul class="divide-y divide-zinc-100">
						{#each data.trackBreakdown as row (row.trackId)}
							<li class="flex items-center justify-between px-4 py-2 text-xs">
								<span class="truncate font-medium text-zinc-700">{row.trackNama}</span>
								<span class="font-mono font-medium text-zinc-900 tabular-nums">{row.count}</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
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
								<td class="px-4 py-2 text-zinc-700">
									<div>{batch.namaGelombang}</div>
									<div class="font-mono text-[11px] text-zinc-500">{batch.academicYear}</div>
								</td>
								<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
									{formatDate(batch.tglMulai)} – {formatDate(batch.tglSelesai)}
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

	<!-- Tabel Pengajuan Menunggu (khusus Admin) -->
	{#if data.isAdmin}
		<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
			<div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
				<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Pengajuan Menunggu</h2>
				<span class="font-mono text-xs text-zinc-500 tabular-nums">
					{data.pendingBatches.length} pengajuan
				</span>
			</div>

			{#if data.pendingBatches.length === 0}
				<div class="px-4 py-10 text-center text-xs text-zinc-500">
					Tidak ada pengajuan sekolah yang menunggu keputusan.
				</div>
			{:else}
				<div class="overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead class="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500">
							<tr>
								<th class="px-4 py-2.5 font-medium">Sekolah</th>
								<th class="px-4 py-2.5 font-medium">TA / Gelombang</th>
								<th class="px-4 py-2.5 text-right font-medium">Kuota Diminta</th>
								<th class="px-4 py-2.5 font-medium">Tgl Surat</th>
								<th class="px-4 py-2.5 font-medium">Status</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-zinc-100">
							{#each data.pendingBatches as batch (batch.id)}
								<tr class="h-11 transition-colors hover:bg-zinc-50/70">
									<td class="px-4 py-2 font-medium text-zinc-900">{batch.schoolNama}</td>
									<td class="px-4 py-2 text-zinc-700">
										<span class="font-mono text-[11px] text-zinc-500">{batch.academicYear}</span>
										<span class="mx-1 text-zinc-300">·</span>
										<span>{batch.namaGelombang}</span>
									</td>
									<td class="px-4 py-2 text-right font-mono text-zinc-900 tabular-nums">
										{batch.kuotaDiminta ?? '—'}
									</td>
									<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
										{formatDate(batch.tglSurat)}
									</td>
									<td class="px-4 py-2">
										<StatusDot tone="warning" label="Diajukan" />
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
