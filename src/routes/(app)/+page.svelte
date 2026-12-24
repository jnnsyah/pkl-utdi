<script lang="ts">
	import { ArrowUpRight } from 'lucide-svelte';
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
		<a
			href="/siswa?status=Aktif"
			class="group block p-4 transition-colors hover:bg-zinc-50/70"
		>
			<div class="flex items-center justify-between">
				<p class="text-xs font-medium text-zinc-500">Siswa Aktif</p>
				<ArrowUpRight
					class="h-3.5 w-3.5 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
					strokeWidth={1.5}
				/>
			</div>
			<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
				{data.stats.activeStudents}
			</p>
		</a>

		<a
			href="/batch?status=Berjalan"
			class="group block p-4 transition-colors hover:bg-zinc-50/70"
		>
			<div class="flex items-center justify-between">
				<p class="text-xs font-medium text-zinc-500">Batch Berjalan</p>
				<ArrowUpRight
					class="h-3.5 w-3.5 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
					strokeWidth={1.5}
				/>
			</div>
			<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
				{data.stats.runningBatches}
			</p>
		</a>

		<a
			href={data.isAdmin ? '/batch?status=Terjadwal' : '/batch?status=Berjalan'}
			class="group block p-4 transition-colors hover:bg-zinc-50/70"
		>
			<div class="flex items-center justify-between">
				<p class="text-xs font-medium text-zinc-500">
					{data.isAdmin ? 'Batch Terjadwal' : 'Sekolah Berjalan'}
				</p>
				<ArrowUpRight
					class="h-3.5 w-3.5 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
					strokeWidth={1.5}
				/>
			</div>
			<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
				{data.isAdmin ? data.stats.scheduledBatches : data.stats.totalSchools}
			</p>
		</a>

		{#if data.isAdmin}
			<a
				href="/sekolah"
				class="group block p-4 transition-colors hover:bg-zinc-50/70"
			>
				<div class="flex items-center justify-between">
					<p class="text-xs font-medium text-zinc-500">Total Sekolah</p>
					<ArrowUpRight
						class="h-3.5 w-3.5 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
						strokeWidth={1.5}
					/>
				</div>
				<p class="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
					{data.stats.totalSchools}
				</p>
			</a>
		{/if}
	</div>

	<!-- Tabel Batch Berjalan -->
	<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
		<div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
			<div class="flex items-center gap-2">
				<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Batch Berjalan</h2>
				<span class="font-mono text-xs text-zinc-500 tabular-nums">
					{data.runningBatches.length}
				</span>
			</div>
			<a
				href="/batch?status=Berjalan"
				class="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900"
			>
				<span>Lihat semua</span>
				<ArrowUpRight class="h-3.5 w-3.5" strokeWidth={1.5} />
			</a>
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
									<a
										href={data.isAdmin ? `/sekolah/${batch.schoolId}` : `/batch/${batch.id}`}
										class="group inline-flex items-center gap-1 hover:text-zinc-700"
									>
										<span>{batch.schoolNama}</span>
										<ArrowUpRight
											class="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
											strokeWidth={1.5}
										/>
									</a>
									{#if batch.schoolKota}
										<div class="text-[11px] font-normal text-zinc-500">{batch.schoolKota}</div>
									{/if}
								</td>
								<td class="px-4 py-2 text-zinc-700">
									<a
										href="/batch/{batch.id}"
										class="group inline-flex items-center gap-1 font-medium text-zinc-800 hover:text-zinc-900"
									>
										<span>{batch.label}</span>
										<ArrowUpRight
											class="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
											strokeWidth={1.5}
										/>
									</a>
								</td>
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
									<a href="/batch/{batch.id}" class="hover:underline">
										{batch.activeStudents}
									</a>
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

	<!-- Siswa Aktif per Jurusan -->
	{#if data.majorBreakdown.length > 0}
		<section class="rounded-lg border border-zinc-200 bg-white">
			<div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
				<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Siswa Aktif per Jurusan</h2>
				<a
					href="/siswa?status=Aktif"
					class="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900"
				>
					<span>Lihat siswa</span>
					<ArrowUpRight class="h-3.5 w-3.5" strokeWidth={1.5} />
				</a>
			</div>
			<div class="grid grid-cols-2 divide-x divide-y divide-zinc-100 sm:grid-cols-3 lg:grid-cols-4">
				{#each data.majorBreakdown as row (row.majorId)}
					<a
						href="/siswa?status=Aktif&jurusan={encodeURIComponent(row.kode)}"
						class="group flex items-center justify-between gap-2 px-4 py-3 text-xs transition-colors hover:bg-zinc-50/70"
					>
						<div class="min-w-0">
							<div class="flex items-center gap-1 font-medium text-zinc-900">
								<span>{row.kode}</span>
								<ArrowUpRight
									class="h-3 w-3 shrink-0 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
									strokeWidth={1.5}
								/>
							</div>
							<div class="truncate text-[11px] text-zinc-500">{row.nama}</div>
						</div>
						<span class="shrink-0 font-mono text-sm font-semibold text-zinc-900 tabular-nums">
							{row.count}
						</span>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Tabel Batch Terjadwal (khusus Admin) -->
	{#if data.isAdmin}
		<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
			<div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
				<div class="flex items-center gap-2">
					<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Batch Terjadwal</h2>
					<span class="font-mono text-xs text-zinc-500 tabular-nums">
						{data.scheduledBatches.length}
					</span>
				</div>
				<a
					href="/batch?status=Terjadwal"
					class="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900"
				>
					<span>Lihat semua</span>
					<ArrowUpRight class="h-3.5 w-3.5" strokeWidth={1.5} />
				</a>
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
									<td class="px-4 py-2 font-medium text-zinc-900">
										<a
											href="/sekolah/{batch.schoolId}"
											class="group inline-flex items-center gap-1 hover:text-zinc-700"
										>
											<span>{batch.schoolNama}</span>
											<ArrowUpRight
												class="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
												strokeWidth={1.5}
											/>
										</a>
									</td>
									<td class="px-4 py-2 text-zinc-700">
										<a
											href="/batch/{batch.id}"
											class="group inline-flex items-center gap-1 font-medium text-zinc-800 hover:text-zinc-900"
										>
											<span>{batch.label}</span>
											<ArrowUpRight
												class="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
												strokeWidth={1.5}
											/>
										</a>
									</td>
									<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
										{formatDateId(batch.tglMulai)} – {formatDateId(batch.tglSelesai)}
									</td>
									<td class="px-4 py-2 text-right font-mono text-zinc-900 tabular-nums">
										<a href="/batch/{batch.id}" class="hover:underline">
											{batch.studentCount}
										</a>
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

		<!-- Tabel Batch Selesai Terbaru (khusus Admin) -->
		{#if data.recentFinishedBatches.length > 0}
			<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
				<div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
					<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Batch Selesai Terbaru</h2>
					<a
						href="/batch?status=Selesai"
						class="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900"
					>
						<span>Lihat semua</span>
						<ArrowUpRight class="h-3.5 w-3.5" strokeWidth={1.5} />
					</a>
				</div>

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
							{#each data.recentFinishedBatches as batch (batch.id)}
								<tr class="h-11 transition-colors hover:bg-zinc-50/70">
									<td class="px-4 py-2 font-medium text-zinc-900">
										<a
											href="/sekolah/{batch.schoolId}"
											class="group inline-flex items-center gap-1 hover:text-zinc-700"
										>
											<span>{batch.schoolNama}</span>
											<ArrowUpRight
												class="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
												strokeWidth={1.5}
											/>
										</a>
									</td>
									<td class="px-4 py-2 text-zinc-700">
										<a
											href="/batch/{batch.id}"
											class="group inline-flex items-center gap-1 font-medium text-zinc-800 hover:text-zinc-900"
										>
											<span>{batch.label}</span>
											<ArrowUpRight
												class="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
												strokeWidth={1.5}
											/>
										</a>
									</td>
									<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
										{formatDateId(batch.tglMulai)} – {formatDateId(batch.tglSelesai)}
									</td>
									<td class="px-4 py-2 text-right font-mono text-zinc-900 tabular-nums">
										<a href="/batch/{batch.id}" class="hover:underline">
											{batch.studentCount}
										</a>
									</td>
									<td class="px-4 py-2">
										<StatusDot tone="neutral" label="Selesai" />
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>
		{/if}
	{/if}
</div>
