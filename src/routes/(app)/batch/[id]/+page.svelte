<script lang="ts">
	import { enhance } from '$app/forms';
	import { Upload, Download, UserPlus, ShieldOff, Mail } from 'lucide-svelte';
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
	import { JENIS_KELAMIN_OPTIONS } from '$lib/student';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const kelasOptions = [
		{ value: '', label: 'Kosongkan' },
		{ value: 'X', label: 'X' },
		{ value: 'XI', label: 'XI' },
		{ value: 'XII', label: 'XII' },
		{ value: 'XIII', label: 'XIII' }
	];

	const jenisKelaminOptions = [
		{ value: '', label: 'Kosongkan' },
		...JENIS_KELAMIN_OPTIONS.map((jk) => ({ value: jk, label: jk }))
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
	let sJenisKelamin = $state('');

	type PreviewRow = {
		rowNumber: number;
		nisn: string;
		nama: string;
		email: string;
		kelas: string;
		jurusan: string;
		jenisKelamin: string;
		status: 'baru' | 'duplikat' | 'error';
		reason?: string;
	};

	type CredentialEntry = { nama: string; email: string; tempPassword: string };
	type SendStatusEntry = { status: 'idle' | 'pending' | 'sent' | 'failed'; error?: string };

	let activeCredentials = $state<CredentialEntry[]>([]);
	let sendStatuses = $state<Record<string, SendStatusEntry>>({});
	let downloadingXlsx = $state(false);
	let sendingEmails = $state(false);
	let bulkGenerating = $state(false);
	let selectedStudentIds = $state<string[]>([]);

	const canManageBulk = $derived(
		data.isAdmin && data.batch.status !== 'Selesai' && data.batch.status !== 'Batal'
	);
	const eligibleStudents = $derived(data.students.filter((s) => !s.isAnonymized));
	const eligiblePageIds = $derived(
		pagedStudents.filter((s) => !s.isAnonymized).map((s) => s.studentId)
	);
	const allPageSelected = $derived(
		eligiblePageIds.length > 0 && eligiblePageIds.every((id) => selectedStudentIds.includes(id))
	);
	const selectedSet = $derived(new Set(selectedStudentIds));

	const previewRows = $derived((form?.preview as PreviewRow[] | undefined) ?? []);

	const sendStats = $derived.by(() => {
		let pending = 0;
		let sent = 0;
		let failed = 0;
		for (const c of activeCredentials) {
			const st = sendStatuses[c.email]?.status ?? 'idle';
			if (st === 'pending') pending++;
			else if (st === 'sent') sent++;
			else if (st === 'failed') failed++;
		}
		const total = activeCredentials.length;
		const completed = sent + failed;
		const started = pending > 0 || completed > 0;
		return { total, pending, sent, failed, completed, started };
	});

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

	function toggleSelectStudent(studentId: string) {
		if (selectedSet.has(studentId)) {
			selectedStudentIds = selectedStudentIds.filter((id) => id !== studentId);
		} else {
			selectedStudentIds = [...selectedStudentIds, studentId];
		}
	}

	function toggleSelectPage() {
		if (allPageSelected) {
			const pageSet = new Set(eligiblePageIds);
			selectedStudentIds = selectedStudentIds.filter((id) => !pageSet.has(id));
		} else {
			const merged = new Set([...selectedStudentIds, ...eligiblePageIds]);
			selectedStudentIds = [...merged];
		}
	}

	function selectAllEligible() {
		selectedStudentIds = eligibleStudents.map((s) => s.studentId);
	}

	function mergeCredentials(incoming: CredentialEntry[]) {
		const map = new Map(activeCredentials.map((c) => [c.email, c]));
		const nextStatuses = { ...sendStatuses };
		for (const item of incoming) {
			map.set(item.email, item);
			nextStatuses[item.email] = { status: 'idle' };
		}
		activeCredentials = [...map.values()];
		sendStatuses = nextStatuses;
	}

	async function bulkGenerateCredentials(action: 'xlsx' | 'email') {
		if (selectedStudentIds.length === 0 || bulkGenerating || sendingEmails) return;
		bulkGenerating = true;
		try {
			const res = await fetch(`/api/batches/${data.batch.id}/bulk-credentials`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ studentIds: selectedStudentIds })
			});
			if (!res.ok) {
				const msg = await res.text().catch(() => '');
				toast.show(msg || 'Gagal membuat kredensial sementara.', 'error');
				return;
			}
			const payload = (await res.json()) as { credentials: CredentialEntry[] };
			mergeCredentials(payload.credentials);
			selectedStudentIds = [];

			if (action === 'xlsx') {
				const ok = await downloadCredentialsXlsx();
				if (ok) {
					toast.show(`Kredensial ${payload.credentials.length} siswa dibuat & diunduh.`, 'success');
				}
			} else {
				await sendCredentialsBulk();
			}
		} catch {
			toast.show('Gagal membuat kredensial sementara.', 'error');
		} finally {
			bulkGenerating = false;
		}
	}

	async function downloadCredentialsXlsx(): Promise<boolean> {
		if (activeCredentials.length === 0 || downloadingXlsx) return false;
		downloadingXlsx = true;
		try {
			const res = await fetch(`/api/batches/${data.batch.id}/credentials-xlsx`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ credentials: activeCredentials })
			});
			if (!res.ok) {
				toast.show('Gagal mengunduh file .xlsx kredensial.', 'error');
				return false;
			}
			const blob = await res.blob();
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = `kredensial-siswa-${data.batch.tglMulai}.xlsx`;
			a.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			return true;
		} catch {
			toast.show('Gagal mengunduh file .xlsx kredensial.', 'error');
			return false;
		} finally {
			downloadingXlsx = false;
		}
	}

	async function sendCredentialsBulk() {
		if (activeCredentials.length === 0 || sendingEmails) return;
		const targets = activeCredentials.filter((c) => sendStatuses[c.email]?.status !== 'sent');

		if (targets.length === 0) return;

		sendingEmails = true;
		const nextStatuses = { ...sendStatuses };
		for (const item of targets) {
			nextStatuses[item.email] = { status: 'pending' };
		}
		sendStatuses = nextStatuses;

		try {
			const res = await fetch(`/api/batches/${data.batch.id}/send-credentials`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ credentials: targets })
			});

			if (!res.ok || !res.body) {
				const msg = await res.text().catch(() => '');
				for (const item of targets) {
					sendStatuses = {
						...sendStatuses,
						[item.email]: { status: 'failed', error: msg || 'Gagal menghubungi server' }
					};
				}
				toast.show(msg || 'Gagal mengirim email kredensial.', 'error');
				return;
			}

			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let buffer = '';

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() ?? '';

				for (const line of lines) {
					if (!line.trim()) continue;
					try {
						const event = JSON.parse(line) as {
							email: string;
							status: 'sent' | 'failed';
							error?: string;
						};
						sendStatuses = {
							...sendStatuses,
							[event.email]: { status: event.status, error: event.error }
						};
					} catch {
						// Ignore malformed chunk line
					}
				}
			}

			if (buffer.trim()) {
				try {
					const event = JSON.parse(buffer) as {
						email: string;
						status: 'sent' | 'failed';
						error?: string;
					};
					sendStatuses = {
						...sendStatuses,
						[event.email]: { status: event.status, error: event.error }
					};
				} catch {
					// Ignore trailing malformed line
				}
			}

			for (const item of targets) {
				if (sendStatuses[item.email]?.status === 'pending') {
					sendStatuses = {
						...sendStatuses,
						[item.email]: { status: 'failed', error: 'Pengiriman terhenti sebelum selesai' }
					};
				}
			}

			const failedAfter = targets.filter((t) => sendStatuses[t.email]?.status !== 'sent').length;
			if (failedAfter === 0) {
				toast.show(`${targets.length} email kredensial berhasil diproses.`, 'success');
			} else {
				toast.show(`${targets.length - failedAfter} terkirim, ${failedAfter} gagal.`, 'error');
			}
		} catch {
			for (const item of targets) {
				if (sendStatuses[item.email]?.status === 'pending') {
					sendStatuses = {
						...sendStatuses,
						[item.email]: { status: 'failed', error: 'Koneksi terputus' }
					};
				}
			}
			toast.show('Koneksi terputus saat mengirim email kredensial.', 'error');
		} finally {
			sendingEmails = false;
		}
	}

	let lastForm: ActionData = null;
	$effect(() => {
		if (!form || form === lastForm) return;
		lastForm = form;
		const incomingCredentials = form.credentials as CredentialEntry[] | undefined;
		if (incomingCredentials && incomingCredentials.length > 0) {
			mergeCredentials(incomingCredentials);
		}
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
			sJenisKelamin = '';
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

	{#if activeCredentials.length > 0}
		<div class="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="text-xs text-emerald-900">
					<p class="font-medium">Kredensial sementara siap ({activeCredentials.length} siswa)</p>
					<p class="mt-0.5 text-emerald-700">
						Password hanya tampil sekali setelah dibuat. Unduh .xlsx atau kirim ke email terdaftar.
					</p>
				</div>
				<div class="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						loading={downloadingXlsx}
						onclick={downloadCredentialsXlsx}
					>
						<Download class="h-3.5 w-3.5" strokeWidth={1.5} />
						Unduh .xlsx
					</Button>
					<Button
						type="button"
						variant="primary"
						size="sm"
						loading={sendingEmails}
						disabled={sendStats.total > 0 && sendStats.sent === sendStats.total}
						onclick={sendCredentialsBulk}
					>
						<Mail class="h-3.5 w-3.5" strokeWidth={1.5} />
						{#if sendingEmails}
							Mengirim ({sendStats.completed}/{sendStats.total})
						{:else if sendStats.sent === sendStats.total}
							Semua Terkirim
						{:else if sendStats.failed > 0 && sendStats.sent + sendStats.failed === sendStats.total}
							Kirim Ulang Gagal ({sendStats.failed})
						{:else if sendStats.sent > 0}
							Kirim Sisa ({sendStats.total - sendStats.sent})
						{:else}
							Kirim ke Email ({activeCredentials.length})
						{/if}
					</Button>
				</div>
			</div>

			{#if sendStats.started}
				<div class="space-y-2 border-t border-emerald-200/80 pt-3">
					<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
						<span class="font-medium text-emerald-950">
							Status Pengiriman: {sendStats.completed} / {sendStats.total}
						</span>
						<div class="flex items-center gap-3 font-mono text-[11px] tabular-nums">
							<span class="text-emerald-700">Terkirim: {sendStats.sent}</span>
							{#if sendStats.failed > 0}
								<span class="text-rose-700">Gagal: {sendStats.failed}</span>
							{/if}
							{#if sendStats.pending > 0}
								<span class="text-amber-700">Menunggu: {sendStats.pending}</span>
							{/if}
						</div>
					</div>

					<div class="h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
						<div
							class="h-full transition-all duration-200 {sendStats.failed > 0 && sendStats.sent === 0
								? 'bg-rose-500'
								: 'bg-emerald-600'}"
							style="width: {sendStats.total > 0 ? Math.round((sendStats.completed / sendStats.total) * 100) : 0}%"
						></div>
					</div>

					<div class="max-h-48 overflow-y-auto rounded-md border border-emerald-200/80 bg-white">
						<ul class="divide-y divide-zinc-100 text-xs">
							{#each activeCredentials as item (item.email)}
								{@const st = sendStatuses[item.email]?.status ?? 'idle'}
								{@const err = sendStatuses[item.email]?.error}
								<li class="flex items-center justify-between gap-3 px-3 py-2">
									<div class="min-w-0">
										<p class="truncate font-medium text-zinc-900">{item.nama}</p>
										<p class="truncate text-[11px] text-zinc-500">{item.email}</p>
										{#if err}
											<p class="mt-0.5 text-[11px] text-rose-600">{err}</p>
										{/if}
									</div>
									<div class="shrink-0">
										{#if st === 'sent'}
											<StatusDot tone="success" label="Terkirim" />
										{:else if st === 'failed'}
											<StatusDot tone="danger" label="Gagal" />
										{:else if st === 'pending'}
											<StatusDot tone="warning" label="Mengirim..." />
										{:else}
											<StatusDot tone="neutral" label="Menunggu" />
										{/if}
									</div>
								</li>
							{/each}
						</ul>
					</div>
				</div>
			{/if}
		</div>
	{/if}

	<section class="space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Data Siswa</h2>
			<span class="font-mono text-xs text-zinc-500 tabular-nums">{data.students.length} siswa</span>
		</div>

		{#if canManageBulk && selectedStudentIds.length > 0}
			<div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2.5">
				<div class="flex flex-wrap items-center gap-2 text-xs text-zinc-700">
					<span class="font-medium text-zinc-900">{selectedStudentIds.length} siswa dipilih</span>
					{#if eligibleStudents.length > selectedStudentIds.length}
						<button
							type="button"
							class="text-zinc-600 underline underline-offset-2 hover:text-zinc-900 cursor-pointer"
							onclick={selectAllEligible}
						>
							Pilih semua ({eligibleStudents.length})
						</button>
					{/if}
					<button
						type="button"
						class="text-zinc-500 hover:text-zinc-900 cursor-pointer"
						onclick={() => (selectedStudentIds = [])}
					>
						Batal
					</button>
				</div>
				<div class="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						loading={bulkGenerating || downloadingXlsx}
						disabled={sendingEmails}
						onclick={() => bulkGenerateCredentials('xlsx')}
					>
						<Download class="h-3.5 w-3.5" strokeWidth={1.5} />
						Reset & Unduh .xlsx
					</Button>
					<Button
						type="button"
						variant="primary"
						size="sm"
						loading={bulkGenerating || sendingEmails}
						onclick={() => bulkGenerateCredentials('email')}
					>
						<Mail class="h-3.5 w-3.5" strokeWidth={1.5} />
						Reset & Kirim Email
					</Button>
				</div>
			</div>
		{/if}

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
								{#if canManageBulk}
									<th class="w-10 px-4 py-2.5">
										<input
											type="checkbox"
											aria-label="Pilih semua siswa di halaman ini"
											checked={allPageSelected}
											disabled={eligiblePageIds.length === 0}
											onchange={toggleSelectPage}
											class="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-500"
										/>
									</th>
								{/if}
								<th class="px-4 py-2.5 font-medium">Siswa</th>
								<th class="px-4 py-2.5 font-medium">NISN</th>
								<th class="px-4 py-2.5 font-medium">Jenis Kelamin</th>
								<th class="px-4 py-2.5 font-medium">Kelas / Jurusan</th>
								<th class="px-4 py-2.5 font-medium">Status</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-zinc-100">
							{#each pagedStudents as s (s.placementId)}
								<tr class="h-11 transition-colors hover:bg-zinc-50/70">
									{#if canManageBulk}
										<td class="w-10 px-4 py-2">
											<input
												type="checkbox"
												aria-label="Pilih {s.nama}"
												checked={selectedSet.has(s.studentId)}
												disabled={s.isAnonymized}
												onchange={() => toggleSelectStudent(s.studentId)}
												class="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-500 disabled:opacity-40"
											/>
										</td>
									{/if}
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
										{s.jenisKelamin ?? '—'}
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
		<div class="grid grid-cols-2 gap-3">
			<Select
				label="Jenis Kelamin (opsional)"
				name="jenisKelamin"
				options={jenisKelaminOptions}
				placeholder="Pilih jenis kelamin"
				bind:value={sJenisKelamin}
			/>
			<Select
				label="Jurusan (opsional)"
				name="jurusan"
				options={majorSelectOptions}
				placeholder="Pilih jurusan"
				bind:value={sJurusan}
			/>
		</div>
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
									{[row.email, row.nisn ? `NISN ${row.nisn}` : null, row.jenisKelamin, row.kelas, row.jurusan]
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
