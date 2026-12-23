<script lang="ts">
	import { enhance } from '$app/forms';
	import { KeyRound, ArrowRight } from 'lucide-svelte';
	import { Badge, Button, Card, Input, toast } from '$lib/components/ui/index.js';
	import { formatDateId } from '$lib/batch';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let nama = $state('');
	let nim = $state('');
	let submitting = $state(false);

	$effect(() => {
		nama = data.profile.nama;
		nim = data.profile.nim ?? '';
	});

	let lastForm: ActionData = null;
	$effect(() => {
		if (!form || form === lastForm) return;
		lastForm = form;
		if (form.success && form.message) {
			toast.show(form.message, 'success');
		} else if (form.error) {
			toast.show(form.error, 'error');
		}
	});

	const joinedDate = $derived(formatDateId(data.profile.createdAt.slice(0, 10)));
</script>

<svelte:head>
	<title>Profil — PKL-Hub</title>
</svelte:head>

<div class="max-w-2xl space-y-6">
	<div data-page-header>
		<h1 class="text-xl font-semibold tracking-tight text-zinc-900">Profil</h1>
		<p class="mt-0.5 text-xs text-zinc-500">Kelola informasi akun dan keamanan login Anda.</p>
	</div>

	<Card class="p-5">
		<div class="mb-5 flex items-center gap-3.5 border-b border-zinc-200 pb-4">
			<div
				class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-base font-semibold text-zinc-900"
			>
				{data.profile.nama.charAt(0).toUpperCase()}
			</div>
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<h2 class="truncate text-sm font-semibold text-zinc-900">{data.profile.nama}</h2>
					<Badge>{data.profile.role}</Badge>
				</div>
				<p class="mt-0.5 truncate text-xs text-zinc-500">
					{data.profile.email} · Bergabung {joinedDate}
				</p>
			</div>
		</div>

		<form
			method="POST"
			action="?/updateProfile"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update({ reset: false });
				};
			}}
			class="space-y-4"
		>
			<Input label="Nama Lengkap" name="nama" required bind:value={nama} />
			<Input
				label="Email"
				type="email"
				value={data.profile.email}
				disabled
				class="text-zinc-500"
			/>

			{#if data.profile.role === 'MENTOR'}
				<Input
					label="NIM (opsional)"
					name="nim"
					placeholder="Masukkan NIM"
					class="font-mono"
					bind:value={nim}
				/>
			{/if}

			<div class="flex items-center justify-end border-t border-zinc-200 pt-4">
				<Button type="submit" variant="primary" size="sm" loading={submitting}>
					Simpan Perubahan
				</Button>
			</div>
		</form>
	</Card>

	<Card class="p-5">
		<div class="flex flex-wrap items-center justify-between gap-4">
			<div class="flex items-start gap-3">
				<div
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-600"
				>
					<KeyRound class="h-4 w-4" strokeWidth={1.5} />
				</div>
				<div>
					<h2 class="text-sm font-semibold text-zinc-900">Keamanan & Password</h2>
					<p class="mt-0.5 text-xs text-zinc-500">
						{#if data.profile.providers.includes('google')}
							Terhubung dengan Google.
						{/if}
						{data.profile.hasPassword
							? 'Ganti password melalui verifikasi OTP email.'
							: 'Belum ada password lokal. Atur password via OTP email.'}
					</p>
				</div>
			</div>
			<a
				href="/ganti-password"
				class="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
			>
				Ganti Password
				<ArrowRight class="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.5} />
			</a>
		</div>
	</Card>
</div>
