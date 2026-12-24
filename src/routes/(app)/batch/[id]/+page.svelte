<script lang="ts">
	import { enhance } from '$app/forms';
	import { Upload, Download, UserPlus, ShieldOff } from 'lucide-svelte';
	import BackLink from '$lib/components/BackLink.svelte';
	import {
		Badge,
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
	import { formatDateId, formatDurationMonths } from '$lib/batch';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const kelasOptions = [
		{ value: '', label: 'Kosongkan' },
		{ value: 'X', label: 'X' },
		{ value: 'XI', label: 'XI' },
		{ value: 'XII', label: 'XII' },
		{ value: 'XIII', label: 'XIII' }
	];

	const majorSelectOptions = $derived([
		{ value: '', label: 'Kosongkan' },
		...data.majorOptions.map((m) => ({ value: m.kode, label: `${m.kode} — ${m.nama}` }))
	]);

	let addOpen = $state(false);
	let importOpen = $state(false);
	let cancelOpen = $state(false);
	let completeOpen = $state(false);
	let anonymizeOpen = $state(false);
	let submitting = $state(false);
	let currentPage = $state(1);

	const PAGE_SIZE = 10;
	const pagedStudents = $derived(
		data.students.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
	);

	let sNama = $state('');
	let sEmail = $state('');
	let sNisn = $state('');
	let sKelas = $state('');
	let sJurusan = $state('');

	type PreviewRow = {
		rowNumber: number;
		nisn: string;
		nama: string;
		email: string;
		kelas: string;
		jurusan: string;
		status: 'baru' | 'duplikat' | 'error';
		reason?: string;
	};

	const previewRows = $derived((form?.preview as PreviewRow[] | undefined) ?? []);
	const credentials = $derived(
		(form?.credentials as Array<{ nama: string; email: string; tempPassword: string }> | undefined) ?? []
	);

	const previewCounts = $derived({
		baru: previewRows.filter((r) => r.status === 'baru').length,
		duplikat: previewRows.filter((r) => r.status === 'duplikat').length,
		error: previewRows.filter((r) => r.status === 'error').length
	});

	function toneForStatus(status: PageData['batch']['status']): 'success' | 'warning' | 'danger' | 'neutral' {
		if (status === 'Berjalan') return 'success';
		if (status === 'Terjadwal') return 'warning';
		if (status === 'Batal') return 'danger';
		return 'neutral';
	}

	function downloadCredentialsCsv() {
		if (credentials.length === 0) return;
		const sanitize = (v: string) => {
			const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
			return `"${safe.replace(/"/g, '""')}"`;
		};
		const lines = [
			'nama,email,password_sementara',
			...credentials.map((c) => [c.nama, c.email, c.tempPassword].map(sanitize).join(','))
		];
		const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `kredensial-siswa-${data.batch.tglMulai}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	}

	let lastForm: ActionData = null;
	$effect(() => {
		if (!form || form === lastForm) return;
		lastForm = form;
		if (form.success && form.message) {
			toast.show(form.message, 'success');
			addOpen = false;
			cancelOpen = false;
			completeOpen = false;
			anonymizeOpen = false;
			if (previewRows.length === 0) {
				importOpen = false;
			}
			sNama = '';
			sEmail = '';
			sNisn = '';
			sKelas = '';
			sJurusan = '';
		} else if (form.error) {
			toast.show(form.error, 'error');
		}
	});
</script>

<svelte:head>
	<title>{data.batch.schoolNama} — Batch — PKL-Hub</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<BackLink fallback="/batch" fallbackLabel="Batch" />
	</div>

	<div data-page-header class="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-5">
		<div>
			<div class="flex flex-wrap items-center gap-2.5">
				<h1 class="text-xl font-semibold tracking-tight text-zinc-900">{data.batch.schoolNama}</h1>
				<StatusDot tone={toneForStatus(data.batch.status)} label={data.batch.status} />
			</div>
			<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
				<span>{data.batch.label}</span>
				<span class="text-zinc-300">·</span>
				<span class="font-mono tabular-nums">
					{formatDateId(data.batch.tglMulai)} – {formatDateId(data.batch.tglSelesai)}
				</span>
				<span class="text-zinc-300">·</span>
				<span class="tabular-nums">{formatDurationMonths(data.batch.tglMulai, data.batch.tglSelesai)}</span>
				{#if data.batch.schoolKota}
					<span class="text-zinc-300">·</span>
					<span>{data.batch.schoolKota}</span>
				{/if}
			</div>
		</div>

		{#if data.isAdmin}
			<div class="flex flex-wrap items-center gap-2">
				{#if data.batch.status === 'Batal'}
					<form
						method="POST"
						action="?/toggleCancel"
						use:enhance={() => {
							return async ({ update }) => {
								await update();
							};
						}}
					>
						<Button type="submit" variant="outline" size="sm">Pulihkan Batch</Button>
					</form>
				{:else if data.batch.status === 'Selesai'}
					{#if data.anonymizableCount > 0}
						<Button
							type="button"
							variant="outline"
							size="sm"
							class="text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
							onclick={() => (anonymizeOpen = true)}
						>
							<ShieldOff class="h-3.5 w-3.5" strokeWidth={1.5} />
							Anonimkan Alumni ({data.anonymizableCount})
						</Button>
					{/if}
				{:else}
					<Button
						type="button"
						variant="outline"
						size="sm"
						onclick={() => (completeOpen = true)}
					>
						Selesaikan Batch
					</Button>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						class="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
						onclick={() => (cancelOpen = true)}
					>
						Batalkan
					</Button>
					<Button type="button" variant="outline" size="sm" onclick={() => (importOpen = true)}>
						<Upload class="h-3.5 w-3.5" strokeWidth={1.5} />
						Import XLSX
					</Button>
					<Button type="button" variant="primary" size="sm" onclick={() => (addOpen = true)}>
						<UserPlus class="h-3.5 w-3.5" strokeWidth={1.75} />
						Tambah Siswa
					</Button>
				{/if}
			</div>
		{/if}
	</div>

	{#if credentials.length > 0}
		<div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3">
			<div class="text-xs text-emerald-900">
				<p class="font-medium">Kredensial sementara siap diunduh ({credentials.length} siswa)</p>
				<p class="mt-0.5 text-emerald-700">
					Password hanya tampil sekali setelah dibuat. Unduh sekarang sebelum meninggalkan halaman.
				</p>
			</div>
			<Button type="button" variant="outline" size="sm" onclick={downloadCredentialsCsv}>
				<Download class="h-3.5 w-3.5" strokeWidth={1.5} />
				Unduh Kredensial (1×)
			</Button>
		</div>
	{/if}

	<section class="space-y-3">
		<div class="flex items-center justify-between">
			<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Data Siswa</h2>
			<span class="font-mono text-xs text-zinc-500 tabular-nums">{data.students.length} siswa</span>
		</div>

		{#if data.students.length === 0}
			<EmptyState message="Belum ada siswa di batch ini.">
				{#snippet action()}
					{#if data.isAdmin && data.batch.status !== 'Selesai' && data.batch.status !== 'Batal'}
						<div class="flex items-center gap-2">
							<Button type="button" variant="outline" size="sm" onclick={() => (importOpen = true)}>
								Import XLSX
							</Button>
							<Button type="button" variant="primary" size="sm" onclick={() => (addOpen = true)}>
								<UserPlus class="h-3.5 w-3.5" strokeWidth={1.75} />
								Tambah Siswa
							</Button>
						</div>
					{/if}
				{/snippet}
			</EmptyState>
		{:else}
			<div class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
				<div class="overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead class="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500">
							<tr>
								<th class="px-4 py-2.5 font-medium">Siswa</th>
								<th class="px-4 py-2.5 font-medium">NISN</th>
								<th class="px-4 py-2.5 font-medium">Kelas / Jurusan</th>
								<th class="px-4 py-2.5 font-medium">Status</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-zinc-100">
							{#each pagedStudents as s (s.placementId)}
								<tr class="h-11 transition-colors hover:bg-zinc-50/70">
									<td class="px-4 py-2">
										<div class="flex flex-wrap items-center gap-1.5">
											<a
												href="/siswa/{s.studentId}"
												class="font-medium text-zinc-900 hover:underline underline-offset-2"
											>
												{s.nama}
											</a>
											{#if s.isAnonymized}
												<Badge>Anonim</Badge>
											{/if}
										</div>
										{#if !s.isAnonymized}
											<div class="text-[11px] text-zinc-500">{s.email}</div>
										{/if}
									</td>
									<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
										{s.nisn ?? '—'}
									</td>
									<td class="px-4 py-2 text-zinc-600">
										{[s.kelas, s.jurusanKode].filter(Boolean).join(' · ') || '—'}
									</td>
									<td class="px-4 py-2">
										<StatusDot
											tone={s.status === 'Aktif'
												? 'success'
												: s.status === 'Ditarik' || s.status === 'Batal'
													? 'danger'
													: 'neutral'}
											label={s.status}
										/>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<Pagination bind:page={currentPage} total={data.students.length} pageSize={PAGE_SIZE} />
			</div>
		{/if}
	</section>
</div>

<!-- Tambah Siswa Manual Drawer -->
<Drawer
	bind:open={addOpen}
	title="Tambah Siswa"
	subtitle="Masukkan data 1 siswa ke batch {data.batch.schoolNama}."
	onClose={() => (addOpen = false)}
>
	<form
		method="POST"
		action="?/addStudent"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				submitting = false;
				await update();
			};
		}}
		class="space-y-4"
	>
		<Input label="Nama Lengkap" name="nama" placeholder="Nama siswa" required bind:value={sNama} />
		<Input
			label="Email"
			name="email"
			type="email"
			placeholder="siswa@sekolah.sch.id"
			required
			bind:value={sEmail}
		/>
		<div class="grid grid-cols-2 gap-3">
			<Input
				label="NISN (opsional)"
				name="nisn"
				placeholder="0012345678"
				inputmode="numeric"
				maxlength={10}
				class="font-mono"
				bind:value={sNisn}
			/>
			<Select
				label="Kelas (opsional)"
				name="kelas"
				options={kelasOptions}
				placeholder="Pilih kelas"
				bind:value={sKelas}
			/>
		</div>
		<Select
			label="Jurusan (opsional)"
			name="jurusan"
			options={majorSelectOptions}
			placeholder="Pilih jurusan"
			bind:value={sJurusan}
		/>
		{#if data.majorOptions.length === 0}
			<p class="text-[11px] text-zinc-500">
				Belum ada jurusan. Kelola di
				<a href="/jurusan" class="underline underline-offset-2 hover:text-zinc-900">Master Jurusan</a>.
			</p>
		{/if}

		<div class="flex items-center justify-end gap-2 border-t border-zinc-200 pt-4">
			<Button type="button" variant="outline" size="sm" onclick={() => (addOpen = false)}>
				Batal
			</Button>
			<Button type="submit" variant="primary" size="sm" loading={submitting}>
				Simpan
			</Button>
		</div>
	</form>
</Drawer>

<!-- Import XLSX Drawer -->
<Drawer
	bind:open={importOpen}
	title="Import Siswa (.xlsx)"
	subtitle="Upload file Excel sesuai template, cek preview, lalu simpan."
	onClose={() => (importOpen = false)}
>
	<div class="space-y-4">
		<div class="flex items-center justify-between rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2.5">
			<span class="text-xs text-zinc-600">Belum punya formatnya?</span>
			<a
				href="/api/batches/{data.batch.id}/template"
				class="inline-flex items-center gap-1 text-xs font-medium text-zinc-900 underline underline-offset-2"
			>
				<Download class="h-3.5 w-3.5" strokeWidth={1.5} />
				Unduh Template .xlsx
			</a>
		</div>

		<form
			method="POST"
			action="?/previewImport"
			enctype="multipart/form-data"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
			class="space-y-3"
		>
			<input
				type="file"
				name="file"
				accept=".xlsx"
				required
				class="block w-full rounded-md border border-dashed border-zinc-300 bg-white px-3 py-4 text-xs text-zinc-600 file:mr-3 file:rounded file:border-0 file:bg-zinc-100 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-zinc-800 hover:file:bg-zinc-200"
			/>
			<Button type="submit" variant="outline" size="sm" class="w-full" loading={submitting}>
				Cek Preview File
			</Button>
		</form>

		{#if previewRows.length > 0}
			<div class="space-y-3 border-t border-zinc-200 pt-4">
				<div class="flex items-center gap-3 text-xs">
					<span class="font-medium text-emerald-700">Baru: {previewCounts.baru}</span>
					<span class="font-medium text-amber-700">Duplikat: {previewCounts.duplikat}</span>
					<span class="font-medium text-rose-700">Error: {previewCounts.error}</span>
				</div>

				<div class="max-h-72 overflow-y-auto rounded-md border border-zinc-200">
					<ul class="divide-y divide-zinc-100 text-xs">
						{#each previewRows as row (row.rowNumber)}
							<li
								class="px-3 py-2 {row.status === 'error'
									? 'border-l-2 border-l-rose-500 bg-rose-50/40'
									: row.status === 'duplikat'
										? 'border-l-2 border-l-amber-400 bg-amber-50/30'
										: ''}"
							>
								<div class="flex items-center justify-between gap-2">
									<span class="truncate font-medium text-zinc-900">
										#{row.rowNumber} · {row.nama || '—'}
									</span>
									<span
										class="shrink-0 text-[10px] font-medium uppercase {row.status === 'baru'
											? 'text-emerald-700'
											: row.status === 'duplikat'
												? 'text-amber-700'
												: 'text-rose-700'}"
									>
										{row.status}
									</span>
								</div>
								<p class="truncate text-[11px] text-zinc-500">
									{[row.email, row.nisn ? `NISN ${row.nisn}` : null, row.kelas, row.jurusan]
										.filter(Boolean)
										.join(' · ')}
								</p>
								{#if row.reason}
									<p class="mt-0.5 text-[11px] text-rose-600">{row.reason}</p>
								{/if}
							</li>
						{/each}
					</ul>
				</div>

				<form
					method="POST"
					action="?/commitImport"
					use:enhance={() => {
						submitting = true;
						return async ({ update }) => {
							submitting = false;
							await update();
						};
					}}
				>
					<input type="hidden" name="rows" value={JSON.stringify(previewRows)} />
					<Button
						type="submit"
						variant="primary"
						size="sm"
						class="w-full"
						disabled={previewCounts.baru === 0}
						loading={submitting}
					>
						Import {previewCounts.baru} Siswa Baru
					</Button>
				</form>
			</div>
		{/if}
	</div>
</Drawer>

<Modal
	bind:open={cancelOpen}
	title="Batalkan Batch"
	description={`Yakin ingin membatalkan batch ${data.batch.schoolNama} (${data.batch.label})? Batch ini akan berstatus Batal dan disembunyikan dari mentor.`}
	onClose={() => (cancelOpen = false)}
>
	<form
		id="cancel-batch-form"
		method="POST"
		action="?/toggleCancel"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				submitting = false;
				await update();
			};
		}}
	></form>

	{#snippet footer()}
		<Button type="button" variant="outline" size="sm" onclick={() => (cancelOpen = false)}>
			Kembali
		</Button>
		<Button
			type="submit"
			form="cancel-batch-form"
			variant="destructive"
			size="sm"
			loading={submitting}
		>
			Ya, Batalkan
		</Button>
	{/snippet}
</Modal>

<Modal
	bind:open={completeOpen}
	title="Selesaikan Batch"
	description={`Yakin ingin menyelesaikan batch ${data.batch.schoolNama} (${data.batch.label})? Status batch menjadi Selesai secara permanen, seluruh siswa Aktif ditandai Selesai, dan data alumni yang tidak aktif di batch lain akan langsung dianonimkan.`}
	onClose={() => (completeOpen = false)}
>
	<form
		id="complete-batch-form"
		method="POST"
		action="?/toggleComplete"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				submitting = false;
				await update();
			};
		}}
	></form>

	{#snippet footer()}
		<Button type="button" variant="outline" size="sm" onclick={() => (completeOpen = false)}>
			Kembali
		</Button>
		<Button
			type="submit"
			form="complete-batch-form"
			variant="primary"
			size="sm"
			loading={submitting}
		>
			Ya, Selesaikan
		</Button>
	{/snippet}
</Modal>

<Modal
	bind:open={anonymizeOpen}
	title="Anonimkan Alumni Batch"
	description={`Yakin ingin menganonimkan ${data.anonymizableCount} alumni di batch ${data.batch.schoolNama} (${data.batch.label})? Email, NISN, password, dan akses login akan dihapus permanen. Nama, sekolah, dan jurusan tetap disimpan.`}
	onClose={() => (anonymizeOpen = false)}
>
	<form
		id="anonymize-batch-form"
		method="POST"
		action="?/anonymizeAlumni"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				submitting = false;
				await update();
			};
		}}
	></form>

	{#snippet footer()}
		<Button type="button" variant="outline" size="sm" onclick={() => (anonymizeOpen = false)}>
			Batal
		</Button>
		<Button
			type="submit"
			form="anonymize-batch-form"
			variant="destructive"
			size="sm"
			loading={submitting}
		>
			Ya, Anonimkan
		</Button>
	{/snippet}
</Modal>
