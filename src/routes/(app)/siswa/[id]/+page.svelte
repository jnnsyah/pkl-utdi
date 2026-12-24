<script lang="ts">
	import { enhance } from '$app/forms';
	import { ArrowUpRight, ShieldOff } from 'lucide-svelte';
	import BackLink from '$lib/components/BackLink.svelte';
	import { Badge, Button, Modal, StatusDot, toast } from '$lib/components/ui/index.js';
	import { daysBetweenIso, formatDateId, formatDurationMonths } from '$lib/batch';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let anonymizeOpen = $state(false);
	let submitting = $state(false);

	let lastForm: ActionData = null;
	$effect(() => {
		if (!form || form === lastForm) return;
		lastForm = form;
		if (form.success && form.message) {
			toast.show(form.message, 'success');
			anonymizeOpen = false;
		} else if (form.error) {
			toast.show(form.error, 'error');
		}
	});

	function toneForStatus(status: string): 'success' | 'danger' | 'neutral' {
		if (status === 'Aktif' || status === 'Berjalan') return 'success';
		if (status === 'Ditarik' || status === 'Batal') return 'danger';
		return 'neutral';
	}

	function formatRemaining(p: PageData['placements'][number]): { text: string; tone: 'urgent' | 'muted' | 'normal' } {
		if (p.status === 'Batal' || p.batchStatus === 'Batal') {
			return { text: 'Dibatalkan', tone: 'muted' };
		}
		if (p.status === 'Ditarik') {
			return { text: 'Ditarik', tone: 'muted' };
		}
		if (p.batchStatus === 'Selesai' || p.status === 'Selesai') {
			return { text: 'Selesai', tone: 'muted' };
		}
		const todayIso = new Date().toISOString().slice(0, 10);
		if (p.batchStatus === 'Terjadwal') {
			const mulaiDalamHari = daysBetweenIso(todayIso, p.tglMulai);
			return mulaiDalamHari <= 0
				? { text: 'Mulai hari ini', tone: 'normal' }
				: { text: `Mulai ${mulaiDalamHari} hari lagi`, tone: 'muted' };
		}
		const sisaHari = daysBetweenIso(todayIso, p.tglSelesai);
		if (sisaHari < 0) return { text: `Lewat ${Math.abs(sisaHari)} hari`, tone: 'urgent' };
		if (sisaHari === 0) return { text: 'Berakhir hari ini', tone: 'urgent' };
		return { text: `${sisaHari} hari lagi`, tone: sisaHari <= 7 ? 'urgent' : 'normal' };
	}
</script>

<svelte:head>
	<title>{data.student.nama} — Siswa — PKL-Hub</title>
</svelte:head>

<div class="max-w-3xl space-y-6">
	<div>
		<BackLink fallback="/siswa" fallbackLabel="Siswa" />
	</div>

	<div data-page-header class="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-5">
		<div>
			<div class="flex flex-wrap items-center gap-2">
				<h1 class="text-xl font-semibold tracking-tight text-zinc-900">{data.student.nama}</h1>
				{#if data.isAnonymized}
					<Badge>Anonim</Badge>
				{/if}
			</div>
			<div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
				{#if !data.isAnonymized}
					<span>{data.student.email}</span>
					<span class="text-zinc-300">·</span>
				{/if}
				<a
					href="/sekolah/{data.student.schoolId}"
					class="text-zinc-700 hover:underline underline-offset-2"
				>
					{data.student.schoolNama}
				</a>
				{#if data.student.nisn && !data.isAnonymized}
					<span class="text-zinc-300">·</span>
					<span class="font-mono text-zinc-600 tabular-nums">NISN {data.student.nisn}</span>
				{/if}
			</div>

			<div class="mt-3 flex flex-wrap items-center gap-1.5">
				{#if data.student.jenisKelamin}
					<Badge>{data.student.jenisKelamin}</Badge>
				{/if}
				{#if data.student.kelas}
					<Badge>Kelas {data.student.kelas}</Badge>
				{/if}
				{#if data.student.jurusanKode}
					<Badge mono>{data.student.jurusanKode}</Badge>
				{/if}
			</div>
		</div>

		{#if data.canAnonymize}
			<Button
				type="button"
				variant="outline"
				size="sm"
				class="text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
				onclick={() => (anonymizeOpen = true)}
			>
				<ShieldOff class="h-3.5 w-3.5" strokeWidth={1.5} />
				Anonimkan Alumni
			</Button>
		{/if}
	</div>

	<section class="space-y-3">
		<h2 class="text-sm font-semibold tracking-tight text-zinc-900">Informasi Penempatan</h2>

		{#if data.placements.length === 0}
			<div class="rounded-lg border border-zinc-200 bg-white px-4 py-6 text-center text-xs text-zinc-500">
				Belum ada informasi penempatan PKL.
			</div>
		{:else}
			<div class="space-y-3">
				{#each data.placements as p (p.id)}
					{@const remaining = formatRemaining(p)}
					<div class="rounded-lg border border-zinc-200 bg-white px-4 py-4">
						<div class="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
							<a
								href="/batch/{p.batchId}"
								class="inline-flex items-center gap-1 text-sm font-medium text-zinc-900 hover:underline underline-offset-2"
							>
								<span>{p.batchLabel}</span>
								<ArrowUpRight class="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
							</a>
							<StatusDot tone={toneForStatus(p.status)} label={p.status} />
						</div>

						<dl class="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
							<div>
								<dt class="text-[11px] font-medium text-zinc-500">Tanggal Mulai</dt>
								<dd class="mt-0.5 font-mono text-xs text-zinc-900 tabular-nums">
									{formatDateId(p.tglMulai)}
								</dd>
							</div>
							<div>
								<dt class="text-[11px] font-medium text-zinc-500">Tanggal Selesai</dt>
								<dd class="mt-0.5 font-mono text-xs text-zinc-900 tabular-nums">
									{formatDateId(p.tglSelesai)}
								</dd>
							</div>
							<div>
								<dt class="text-[11px] font-medium text-zinc-500">Durasi</dt>
								<dd class="mt-0.5 text-xs font-medium text-zinc-900 tabular-nums">
									{formatDurationMonths(p.tglMulai, p.tglSelesai)}
								</dd>
							</div>
							<div>
								<dt class="text-[11px] font-medium text-zinc-500">Sisa Waktu</dt>
								<dd
									class="mt-0.5 text-xs font-medium tabular-nums {remaining.tone === 'urgent'
										? 'text-rose-600'
										: remaining.tone === 'muted'
											? 'text-zinc-500'
											: 'text-zinc-900'}"
								>
									{remaining.text}
								</dd>
							</div>
						</dl>
					</div>
				{/each}
			</div>
		{/if}
	</section>
</div>

<Modal
	bind:open={anonymizeOpen}
	title="Anonimkan Data Alumni"
	description={`Yakin ingin menganonimkan ${data.student.nama}? Email, NISN, password, dan akses login akan dihapus permanen. Nama, sekolah, dan jurusan tetap disimpan.`}
	onClose={() => (anonymizeOpen = false)}
>
	<form
		id="anonymize-student-form"
		method="POST"
		action="?/anonymize"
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
			form="anonymize-student-form"
			variant="destructive"
			size="sm"
			loading={submitting}
		>
			Ya, Anonimkan
		</Button>
	{/snippet}
</Modal>
