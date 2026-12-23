<script lang="ts">
	import { enhance } from '$app/forms';
	import { Plus, Pencil, Trash2, Users } from 'lucide-svelte';
	import {
		Button,
		Drawer,
		EmptyState,
		Input,
		Modal,
		Pagination,
		StatusDot,
		toast
	} from '$lib/components/ui/index.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type MajorRow = PageData['majors'][number];

	let drawerOpen = $state(false);
	let deleteOpen = $state(false);
	let submitting = $state(false);
	let editing = $state<MajorRow | null>(null);
	let deleting = $state<MajorRow | null>(null);
	let currentPage = $state(1);

	const PAGE_SIZE = 10;
	const pagedMajors = $derived(
		data.majors.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
	);

	let formKode = $state('');
	let formNama = $state('');
	let formActive = $state(true);

	function openCreate() {
		editing = null;
		formKode = '';
		formNama = '';
		formActive = true;
		drawerOpen = true;
	}

	function openEdit(row: MajorRow) {
		editing = row;
		formKode = row.kode;
		formNama = row.nama;
		formActive = row.isActive;
		drawerOpen = true;
	}

	function openDelete(row: MajorRow) {
		deleting = row;
		deleteOpen = true;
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
	<title>Jurusan — PKL-Hub</title>
</svelte:head>

<div class="space-y-5">
	<div data-page-header class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold tracking-tight text-zinc-900">Jurusan</h1>
			<p class="mt-0.5 text-xs text-zinc-500">
				Master data kompetensi keahlian SMK untuk form tambah siswa & template import Excel.
			</p>
		</div>
		<Button type="button" variant="primary" size="sm" onclick={openCreate}>
			<Plus class="h-3.5 w-3.5" strokeWidth={1.75} />
			Jurusan
		</Button>
	</div>

	{#if data.majors.length === 0}
		<EmptyState message="Belum ada master jurusan.">
			{#snippet action()}
				<Button type="button" variant="outline" size="sm" onclick={openCreate}>
					<Plus class="h-3.5 w-3.5" strokeWidth={1.75} />
					Jurusan
				</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
			<div class="overflow-x-auto">
				<table class="w-full text-left text-xs">
					<thead class="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500">
						<tr>
							<th class="px-4 py-2.5 font-medium">Kode</th>
							<th class="px-4 py-2.5 font-medium">Nama Jurusan</th>
							<th class="px-4 py-2.5 text-right font-medium">Siswa</th>
							<th class="px-4 py-2.5 font-medium">Status</th>
							<th class="px-4 py-2.5 text-right font-medium">Aksi</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-zinc-100">
						{#each pagedMajors as row (row.id)}
							<tr class="h-11 transition-colors hover:bg-zinc-50/70">
								<td class="px-4 py-2 font-mono font-medium text-zinc-900">{row.kode}</td>
								<td class="px-4 py-2 text-zinc-800">{row.nama}</td>
								<td class="px-4 py-2 text-right font-mono text-zinc-900 tabular-nums">
									<span class="inline-flex items-center justify-end gap-1">
										<Users class="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
										{row.studentCount}
									</span>
								</td>
								<td class="px-4 py-2">
									<StatusDot
										tone={row.isActive ? 'success' : 'neutral'}
										label={row.isActive ? 'Aktif' : 'Nonaktif'}
									/>
								</td>
								<td class="px-4 py-2 text-right">
									<div class="inline-flex items-center gap-0.5">
										<button
											type="button"
											onclick={() => openEdit(row)}
											title="Edit jurusan"
											aria-label="Edit jurusan {row.kode}"
											class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
										>
											<Pencil class="h-3.5 w-3.5" strokeWidth={1.5} />
										</button>
										<button
											type="button"
											onclick={() => openDelete(row)}
											title="Hapus jurusan"
											aria-label="Hapus jurusan {row.kode}"
											class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
										>
											<Trash2 class="h-3.5 w-3.5" strokeWidth={1.5} />
										</button>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<Pagination bind:page={currentPage} total={data.majors.length} pageSize={PAGE_SIZE} />
		</section>
	{/if}
</div>

<Drawer
	bind:open={drawerOpen}
	title={editing ? `Edit Jurusan · ${editing.kode}` : 'Tambah Jurusan'}
	subtitle="Kode jurusan otomatis disimpan huruf besar (contoh: RPL, TKJ, DKV)."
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
			<input type="hidden" name="isActive" value={formActive ? 'true' : 'false'} />
		{/if}

		<Input
			label="Kode Jurusan"
			name="kode"
			placeholder="RPL"
			required
			class="font-mono uppercase"
			bind:value={formKode}
		/>
		<Input
			label="Nama Jurusan"
			name="nama"
			placeholder="Rekayasa Perangkat Lunak"
			required
			bind:value={formNama}
		/>

		{#if editing}
			<label class="flex items-center gap-2 text-xs text-zinc-700">
				<input
					type="checkbox"
					bind:checked={formActive}
					class="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900"
				/>
				Aktif (tampil di pilihan siswa & template Excel)
			</label>
		{/if}

		<div class="flex items-center justify-end gap-2 border-t border-zinc-200 pt-4">
			<Button type="button" variant="outline" size="sm" onclick={() => (drawerOpen = false)}>
				Batal
			</Button>
			<Button type="submit" variant="primary" size="sm" loading={submitting}>
				Simpan
			</Button>
		</div>
	</form>
</Drawer>

<Modal
	bind:open={deleteOpen}
	title="Hapus Jurusan"
	description={deleting
		? `Yakin ingin menghapus jurusan ${deleting.kode} (${deleting.nama})?`
		: ''}
	onClose={() => (deleteOpen = false)}
>
	{#if deleting}
		<form
			id="delete-major-form"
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
			form="delete-major-form"
			variant="destructive"
			size="sm"
			loading={submitting}
		>
			Hapus
		</Button>
	{/snippet}
</Modal>
