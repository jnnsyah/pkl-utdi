<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { Plus, Pencil, Trash2, ArrowUpRight, Users } from 'lucide-svelte';
	import {
		Button,
		Drawer,
		EmptyState,
		Input,
		Modal,
		Pagination,
		Select,
		StatusDot,
		toast
	} from '$lib/components/ui/index.js';
	import SchoolCombobox, { type SelectedSchool } from '$lib/components/SchoolCombobox.svelte';
	import { formatDateId, formatDurationMonths } from '$lib/batch';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const tabs = ['Berjalan', 'Terjadwal', 'Selesai', 'Batal'] as const;
	type BatchRow = PageData['batches'][number];

	let drawerOpen = $state(false);
	let deleteOpen = $state(false);
	let submitting = $state(false);
	let editing = $state<BatchRow | null>(null);
	let deleting = $state<BatchRow | null>(null);
	let currentPage = $state(1);

	const PAGE_SIZE = 10;
	const pagedBatches = $derived(
		data.batches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
	);

	const yearSelectOptions = $derived([
		{ value: '', label: 'Semua Tahun' },
		...data.yearOptions.map((yr) => ({ value: yr, label: yr }))
	]);

	const schoolSelectOptions = $derived([
		{ value: '', label: 'Semua Sekolah' },
		...data.schoolOptions.map((s) => ({ value: s.id, label: s.nama }))
	]);

	let selectedSchool = $state<SelectedSchool | null>(null);
	let formTglMulai = $state('');
	let formTglSelesai = $state('');

	function updateQuery(next: { status?: string; year?: string; school?: string }) {
		const params = new URLSearchParams();
		const status = next.status ?? data.activeStatus;
		const year = next.year ?? data.activeYear;
		const school = next.school ?? data.activeSchool;

		if (status && status !== 'Berjalan') params.set('status', status);
		if (year) params.set('year', year);
		if (school) params.set('school', school);
		const qs = params.toString();
		currentPage = 1;
		goto(qs ? `/batch?${qs}` : '/batch');
	}

	function openCreate() {
		editing = null;
		selectedSchool = null;
		formTglMulai = '';
		formTglSelesai = '';
		drawerOpen = true;
	}

	function openEdit(row: BatchRow) {
		editing = row;
		selectedSchool = null;
		formTglMulai = row.tglMulai;
		formTglSelesai = row.tglSelesai;
		drawerOpen = true;
	}

	function openDelete(row: BatchRow) {
		deleting = row;
		deleteOpen = true;
	}

	function toneForStatus(status: BatchRow['status']): 'success' | 'warning' | 'danger' | 'neutral' {
		if (status === 'Berjalan') return 'success';
		if (status === 'Terjadwal') return 'warning';
		if (status === 'Batal') return 'danger';
		return 'neutral';
	}

	let lastForm: ActionData = null;
	$effect(() => {
		if (!form || form === lastForm) return;
		lastForm = form;
		if (form.success && form.message) {
			toast.show(form.message, 'success');
			drawerOpen = false;
			deleteOpen = false;
		} else if (form.error) {
			toast.show(form.error, 'error');
		}
	});
</script>

<svelte:head>
	<title>Batch — PKL-Hub</title>
</svelte:head>

<div class="space-y-5">
	<div data-page-header class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold tracking-tight text-zinc-900">
				{data.isAdmin ? 'Batch PKL' : 'Batch Berjalan'}
			</h1>
			<p class="mt-0.5 text-xs text-zinc-500">
				{data.isAdmin
					? 'Pilih sekolah SMK dan periode PKL, lalu tambahkan atau import siswa di dalam batch.'
					: 'Daftar gelombang PKL yang sedang berjalan.'}
			</p>
		</div>
		{#if data.isAdmin}
			<Button type="button" variant="primary" size="sm" onclick={openCreate}>
				<Plus class="h-3.5 w-3.5" strokeWidth={1.75} />
				Batch
			</Button>
		{/if}
	</div>

	{#if data.isAdmin}
		<div role="tablist" aria-label="Status batch" class="flex flex-wrap items-center gap-1 border-b border-zinc-200">
			{#each tabs as tab (tab)}
				<button
					type="button"
					role="tab"
					aria-selected={data.activeStatus === tab}
					onclick={() => updateQuery({ status: tab })}
					class="relative inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors {data.activeStatus ===
					tab
						? 'text-zinc-900 after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[2px] after:bg-zinc-900'
						: 'text-zinc-500 hover:text-zinc-800'}"
				>
					<span>{tab}</span>
					<span class="font-mono text-[11px] text-zinc-400 tabular-nums">
						{data.statusCounts[tab]}
					</span>
				</button>
			{/each}
		</div>
	{/if}

	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex flex-wrap items-center gap-2">
			<Select
				size="sm"
				ariaLabel="Filter tahun"
				options={yearSelectOptions}
				value={data.activeYear}
				placeholder="Semua Tahun"
				onchange={(val) => updateQuery({ year: val })}
				class="w-36"
			/>

			<Select
				size="sm"
				ariaLabel="Filter sekolah"
				options={schoolSelectOptions}
				value={data.activeSchool}
				placeholder="Semua Sekolah"
				onchange={(val) => updateQuery({ school: val })}
				class="w-56"
			/>
		</div>

		<span class="font-mono text-xs text-zinc-500 tabular-nums">
			{data.batches.length} batch
		</span>
	</div>

	{#if data.batches.length === 0}
		<EmptyState message="Tidak ada batch pada filter ini.">
			{#snippet action()}
				{#if data.isAdmin}
					<Button type="button" variant="outline" size="sm" onclick={openCreate}>
						<Plus class="h-3.5 w-3.5" strokeWidth={1.75} />
						Batch
					</Button>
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
							<th class="px-4 py-2.5 font-medium">Gelombang</th>
							<th class="px-4 py-2.5 font-medium">Periode</th>
							<th class="px-4 py-2.5 text-right font-medium">Siswa</th>
							<th class="px-4 py-2.5 font-medium">Status</th>
							<th class="px-4 py-2.5 text-right font-medium">Aksi</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-zinc-100">
						{#each pagedBatches as batch (batch.id)}
							<tr class="h-11 transition-colors hover:bg-zinc-50/70">
								<td class="px-4 py-2 font-medium text-zinc-900">
									<a
										href="/batch/{batch.id}"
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
								<td class="px-4 py-2 text-zinc-800">{batch.label}</td>
								<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
									<div>{formatDateId(batch.tglMulai)} – {formatDateId(batch.tglSelesai)}</div>
									<div class="font-sans text-[11px] text-zinc-500">
										{formatDurationMonths(batch.tglMulai, batch.tglSelesai)}
									</div>
								</td>
								<td class="px-4 py-2 text-right font-mono font-medium text-zinc-900 tabular-nums">
									<span class="inline-flex items-center justify-end gap-1">
										<Users class="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
										{batch.studentCount}
									</span>
								</td>
								<td class="px-4 py-2">
									<StatusDot tone={toneForStatus(batch.status)} label={batch.status} />
								</td>
								<td class="px-4 py-2 text-right">
									<div class="inline-flex items-center gap-0.5">
										<a
											href="/batch/{batch.id}"
											title="Lihat siswa"
											aria-label="Lihat siswa batch {batch.schoolNama}"
											class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
										>
											<Users class="h-3.5 w-3.5" strokeWidth={1.5} />
										</a>
										{#if data.isAdmin}
											<button
												type="button"
												onclick={() => openEdit(batch)}
												title="Edit periode"
												aria-label="Edit batch {batch.schoolNama}"
												class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
											>
												<Pencil class="h-3.5 w-3.5" strokeWidth={1.5} />
											</button>
											<button
												type="button"
												onclick={() => openDelete(batch)}
												title="Hapus batch"
												aria-label="Hapus batch {batch.schoolNama}"
												class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
											>
												<Trash2 class="h-3.5 w-3.5" strokeWidth={1.5} />
											</button>
										{/if}
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<Pagination bind:page={currentPage} total={data.batches.length} pageSize={PAGE_SIZE} />
		</section>
	{/if}
</div>

<Drawer
	bind:open={drawerOpen}
	title={editing ? `Edit Batch · ${editing.schoolNama}` : 'Tambah Batch'}
	subtitle={editing
		? 'Status otomatis mengikuti tanggal mulai & selesai.'
		: 'Cari SMK dari database / Dapodik, lalu tentukan tanggal mulai & selesai.'}
	onClose={() => (drawerOpen = false)}
>
	<form
		method="POST"
		action={editing ? '?/update' : '?/create'}
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				submitting = false;
				await update();
			};
		}}
		class="space-y-4"
	>
		{#if editing}
			<input type="hidden" name="id" value={editing.id} />
		{:else}
			<SchoolCombobox bind:selected={selectedSchool} />
		{/if}

		<div class="grid grid-cols-2 gap-3">
			<Input label="Tanggal Mulai" name="tglMulai" type="date" required bind:value={formTglMulai} />
			<Input
				label="Tanggal Selesai"
				name="tglSelesai"
				type="date"
				required
				bind:value={formTglSelesai}
			/>
		</div>

		<div class="flex items-center justify-end gap-2 border-t border-zinc-200 pt-4">
			<Button type="button" variant="outline" size="sm" onclick={() => (drawerOpen = false)}>
				Batal
			</Button>
			<Button type="submit" variant="primary" size="sm" loading={submitting}>
				{editing ? 'Simpan' : 'Lanjut ke Data Siswa'}
			</Button>
		</div>
	</form>
</Drawer>

<Modal
	bind:open={deleteOpen}
	title="Hapus Batch"
	description={deleting
		? `Yakin ingin menghapus batch ${deleting.schoolNama} (${deleting.label})? Data placement siswa di batch ini ikut terhapus (khusus dev).`
		: ''}
	onClose={() => (deleteOpen = false)}
>
	{#if deleting}
		<form
			id="delete-batch-form"
			method="POST"
			action="?/delete"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
		>
			<input type="hidden" name="id" value={deleting.id} />
		</form>
	{/if}

	{#snippet footer()}
		<Button type="button" variant="outline" size="sm" onclick={() => (deleteOpen = false)}>
			Batal
		</Button>
		<Button
			type="submit"
			form="delete-batch-form"
			variant="destructive"
			size="sm"
			loading={submitting}
		>
			Hapus
		</Button>
	{/snippet}
</Modal>
