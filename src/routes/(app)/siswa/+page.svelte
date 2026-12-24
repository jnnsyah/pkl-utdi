<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { Search, Pencil, ArrowUpRight } from 'lucide-svelte';
	import {
		Badge,
		Button,
		Drawer,
		EmptyState,
		Input,
		Pagination,
		Select,
		StatusDot,
		toast
	} from '$lib/components/ui/index.js';
	import { formatDurationMonths } from '$lib/batch';
	import { JENIS_KELAMIN_OPTIONS } from '$lib/student';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type StudentRow = PageData['students'][number];

	const PAGE_SIZE = 10;
	let currentPage = $state(1);
	let searchQuery = $state('');

	let drawerOpen = $state(false);
	let submitting = $state(false);
	let editing = $state<StudentRow | null>(null);

	let formNama = $state('');
	let formNisn = $state('');
	let formKelas = $state('');
	let formJenisKelamin = $state('');
	let formJurusan = $state('');
	let formStatus = $state<StudentRow['status']>('Aktif');

	const jenisKelaminOptions = [
		{ value: '', label: 'Kosongkan' },
		...JENIS_KELAMIN_OPTIONS.map((jk) => ({ value: jk, label: jk }))
	];

	const jenisKelaminFilterOptions = [
		{ value: '', label: 'Semua Gender' },
		...JENIS_KELAMIN_OPTIONS.map((jk) => ({ value: jk, label: jk }))
	];

	const kelasOptions = [
		{ value: '', label: 'Kosongkan' },
		{ value: 'X', label: 'X' },
		{ value: 'XI', label: 'XI' },
		{ value: 'XII', label: 'XII' },
		{ value: 'XIII', label: 'XIII' }
	];

	const statusOptions = [
		{ value: 'Aktif', label: 'Aktif' },
		{ value: 'Selesai', label: 'Selesai' },
		{ value: 'Ditarik', label: 'Ditarik' },
		{ value: 'Batal', label: 'Batal' }
	];

	const statusFilterOptions = $derived([
		{ value: '', label: 'Semua Status' },
		...data.statusOptions.map((st) => ({ value: st, label: st }))
	]);

	const schoolSelectOptions = $derived([
		{ value: '', label: 'Semua Sekolah' },
		...data.schoolOptions.map((s) => ({ value: s.id, label: s.nama }))
	]);

	const majorSelectOptions = $derived([
		{ value: '', label: 'Semua Jurusan' },
		...data.majorOptions.map((m) => ({ value: m.kode, label: `${m.kode} — ${m.nama}` }))
	]);

	const majorFormOptions = $derived([
		{ value: '', label: 'Kosongkan' },
		...data.majorFormOptions.map((m) => ({ value: m.kode, label: `${m.kode} — ${m.nama}` }))
	]);

	const filteredStudents = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return data.students;
		return data.students.filter(
			(s) =>
				s.nama.toLowerCase().includes(q) ||
				s.email.toLowerCase().includes(q) ||
				(s.nisn?.toLowerCase().includes(q) ?? false)
		);
	});

	const pagedStudents = $derived(
		filteredStudents.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
	);

	let lastActiveQ = '';
	$effect(() => {
		if (data.activeQ !== lastActiveQ) {
			lastActiveQ = data.activeQ;
			searchQuery = data.activeQ;
		}
	});

	function updateQuery(next: {
		school?: string;
		jurusan?: string;
		jenisKelamin?: string;
		status?: string;
	}) {
		const params = new URLSearchParams();
		const q = searchQuery.trim();
		const school = next.school ?? data.activeSchool;
		const jurusan = next.jurusan ?? data.activeJurusan;
		const jenisKelamin = next.jenisKelamin ?? data.activeJenisKelamin;
		const status = next.status ?? data.activeStatus;

		if (q) params.set('q', q);
		if (school) params.set('school', school);
		if (jurusan) params.set('jurusan', jurusan);
		if (jenisKelamin) params.set('jenis_kelamin', jenisKelamin);
		if (status) params.set('status', status);

		const qs = params.toString();
		currentPage = 1;
		goto(qs ? `/siswa?${qs}` : '/siswa');
	}

	function handleSearchInput(val: string) {
		searchQuery = val;
		currentPage = 1;
		const params = new URLSearchParams(window.location.search);
		const trimmed = val.trim();
		if (trimmed) {
			params.set('q', trimmed);
		} else {
			params.delete('q');
		}
		const qs = params.toString();
		history.replaceState(history.state, '', qs ? `/siswa?${qs}` : '/siswa');
	}

	function openEdit(row: StudentRow) {
		editing = row;
		formNama = row.nama;
		formNisn = row.nisn ?? '';
		formKelas = row.kelas ?? '';
		formJenisKelamin = row.jenisKelamin ?? '';
		formJurusan = row.jurusanKode ?? '';
		formStatus = row.status;
		drawerOpen = true;
	}

	function toneForStatus(status: StudentRow['status']): 'success' | 'danger' | 'neutral' {
		if (status === 'Aktif') return 'success';
		if (status === 'Ditarik' || status === 'Batal') return 'danger';
		return 'neutral';
	}

	let lastForm: ActionData = null;
	$effect(() => {
		if (!form || form === lastForm) return;
		lastForm = form;
		if (form.success && form.message) {
			toast.show(form.message, 'success');
			drawerOpen = false;
		} else if (form.error) {
			toast.show(form.error, 'error');
		}
	});
</script>

<svelte:head>
	<title>Siswa — PKL-Hub</title>
</svelte:head>

<div class="space-y-5">
	<div data-page-header class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold tracking-tight text-zinc-900">Siswa</h1>
			<p class="mt-0.5 text-xs text-zinc-500">
				{data.isAdmin
					? 'Daftar seluruh siswa PKL lintas batch dan sekolah.'
					: 'Daftar siswa PKL pada batch yang sedang berjalan.'}
			</p>
		</div>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex flex-wrap items-center gap-2">
			<div class="relative w-60">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
					strokeWidth={1.5}
				/>
				<input
					type="text"
					value={searchQuery}
					oninput={(e) => handleSearchInput(e.currentTarget.value)}
					placeholder="Cari nama, email, NISN..."
					aria-label="Cari siswa"
					class="h-8 w-full rounded-md border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 hover:border-zinc-300 focus:border-zinc-400 focus:outline-none"
				/>
			</div>

			<Select
				size="sm"
				ariaLabel="Filter sekolah"
				options={schoolSelectOptions}
				value={data.activeSchool}
				placeholder="Semua Sekolah"
				onchange={(val) => updateQuery({ school: val })}
				class="w-52"
			/>

			<Select
				size="sm"
				ariaLabel="Filter jurusan"
				options={majorSelectOptions}
				value={data.activeJurusan}
				placeholder="Semua Jurusan"
				onchange={(val) => updateQuery({ jurusan: val })}
				class="w-40"
			/>

			<Select
				size="sm"
				ariaLabel="Filter jenis kelamin"
				options={jenisKelaminFilterOptions}
				value={data.activeJenisKelamin}
				placeholder="Semua Gender"
				onchange={(val) => updateQuery({ jenisKelamin: val })}
				class="w-36"
			/>

			<Select
				size="sm"
				ariaLabel="Filter status"
				options={statusFilterOptions}
				value={data.activeStatus}
				placeholder="Semua Status"
				onchange={(val) => updateQuery({ status: val })}
				class="w-36"
			/>
		</div>

		<span class="font-mono text-xs text-zinc-500 tabular-nums">
			{filteredStudents.length} siswa
		</span>
	</div>

	{#if filteredStudents.length === 0}
		<EmptyState message="Tidak ada siswa pada filter ini." />
	{:else}
		<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
			<div class="overflow-x-auto">
				<table class="w-full text-left text-xs">
					<thead class="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500">
						<tr>
							<th class="px-4 py-2.5 font-medium">Siswa</th>
							<th class="px-4 py-2.5 font-medium">Sekolah / Batch</th>
							<th class="px-4 py-2.5 font-medium">NISN</th>
							<th class="px-4 py-2.5 font-medium">Jenis Kelamin</th>
							<th class="px-4 py-2.5 font-medium">Kelas / Jurusan</th>
							<th class="px-4 py-2.5 font-medium">Status</th>
							{#if data.isAdmin}
								<th class="px-4 py-2.5 text-right font-medium">Aksi</th>
							{/if}
						</tr>
					</thead>
					<tbody class="divide-y divide-zinc-100">
						{#each pagedStudents as s (s.placementId)}
							<tr class="h-11 transition-colors hover:bg-zinc-50/70">
								<td class="px-4 py-2">
									<div class="flex flex-wrap items-center gap-1.5">
										<a
											href="/siswa/{s.studentId}"
											class="group inline-flex items-center gap-1 font-medium text-zinc-900 hover:text-zinc-700"
										>
											<span>{s.nama}</span>
											<ArrowUpRight
												class="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
												strokeWidth={1.5}
											/>
										</a>
										{#if s.isAnonymized}
											<Badge>Anonim</Badge>
										{/if}
									</div>
									{#if !s.isAnonymized}
										<div class="text-[11px] text-zinc-500">{s.email}</div>
									{/if}
								</td>
								<td class="px-4 py-2">
									<a
										href="/batch/{s.batchId}"
										class="text-zinc-800 hover:underline underline-offset-2"
									>
										{s.schoolNama}
									</a>
									<div class="text-[11px] text-zinc-500">
										{s.batchLabel} · {formatDurationMonths(s.batchTglMulai, s.batchTglSelesai)}
									</div>
								</td>
								<td class="px-4 py-2 font-mono text-[11px] text-zinc-600 tabular-nums">
									{s.nisn ?? '—'}
								</td>
								<td class="px-4 py-2 text-zinc-600">
									{s.jenisKelamin ?? '—'}
								</td>
								<td class="px-4 py-2 text-zinc-600">
									{[s.kelas, s.jurusanKode].filter(Boolean).join(' · ') || '—'}
								</td>
								<td class="px-4 py-2">
									<StatusDot tone={toneForStatus(s.status)} label={s.status} />
								</td>
								{#if data.isAdmin}
									<td class="px-4 py-2 text-right">
										{#if !s.isAnonymized}
											<button
												type="button"
												onclick={() => openEdit(s)}
												title="Edit siswa"
												aria-label="Edit siswa {s.nama}"
												class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
											>
												<Pencil class="h-3.5 w-3.5" strokeWidth={1.5} />
											</button>
										{/if}
									</td>
								{/if}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<Pagination bind:page={currentPage} total={filteredStudents.length} pageSize={PAGE_SIZE} />
		</section>
	{/if}
</div>

<Drawer
	bind:open={drawerOpen}
	title={editing ? `Edit Siswa · ${editing.nama}` : 'Edit Siswa'}
	subtitle={editing
		? `${editing.schoolNama} · ${editing.batchLabel} · ${formatDurationMonths(editing.batchTglMulai, editing.batchTglSelesai)}`
		: ''}
	onClose={() => (drawerOpen = false)}
>
	{#if editing}
		<form
			method="POST"
			action="?/update"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
			class="space-y-4"
		>
			<input type="hidden" name="placementId" value={editing.placementId} />
			<input type="hidden" name="studentId" value={editing.studentId} />
			<input type="hidden" name="userId" value={editing.userId} />

			<Input label="Nama Lengkap" name="nama" required bind:value={formNama} />
			<div class="grid grid-cols-2 gap-3">
				<Input
					label="NISN (opsional)"
					name="nisn"
					placeholder="0012345678"
					inputmode="numeric"
					maxlength={10}
					class="font-mono"
					bind:value={formNisn}
				/>
				<Select
					label="Kelas (opsional)"
					name="kelas"
					options={kelasOptions}
					placeholder="Pilih kelas"
					bind:value={formKelas}
				/>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<Select
					label="Jenis Kelamin (opsional)"
					name="jenisKelamin"
					options={jenisKelaminOptions}
					placeholder="Pilih jenis kelamin"
					bind:value={formJenisKelamin}
				/>
				<Select
					label="Jurusan (opsional)"
					name="jurusan"
					options={majorFormOptions}
					placeholder="Pilih jurusan"
					bind:value={formJurusan}
				/>
			</div>
			<Select
				label="Status Placement"
				name="status"
				options={statusOptions}
				bind:value={formStatus}
			/>

			<div class="flex items-center justify-end gap-2 border-t border-zinc-200 pt-4">
				<Button type="button" variant="outline" size="sm" onclick={() => (drawerOpen = false)}>
					Batal
				</Button>
				<Button type="submit" variant="primary" size="sm" loading={submitting}>
					Simpan
				</Button>
			</div>
		</form>
	{/if}
</Drawer>
