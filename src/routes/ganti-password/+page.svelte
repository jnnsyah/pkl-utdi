<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, Card, Input } from '$lib/components/ui/index.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let loading = $state(false);
	let currentPassword = $state('');
	let password = $state('');
	let confirmPassword = $state('');
</script>

<div class="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
	<Card class="w-full max-w-sm p-6">
		<div class="mb-5">
			<h1 class="text-lg font-semibold tracking-tight text-zinc-900">Ganti Password</h1>
			<p class="mt-0.5 text-sm text-zinc-500">
				{#if data.mustChangePassword}
					Anda menggunakan password sementara. Buat password baru untuk melanjutkan.
				{:else}
					Perbarui password akun Anda.
				{/if}
			</p>
		</div>

		{#if form?.error}
			<div
				class="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
				role="alert"
			>
				{form.error}
			</div>
		{/if}

		<form
			method="POST"
			use:enhance={() => {
				loading = true;
				return async ({ update }) => {
					loading = false;
					await update();
				};
			}}
			class="space-y-3.5"
		>
			{#if !data.mustChangePassword && data.hasPassword}
				<Input
					label="Password Saat Ini"
					name="currentPassword"
					type="password"
					autocomplete="current-password"
					placeholder="••••••••"
					required
					bind:value={currentPassword}
				/>
			{/if}
			<Input
				label="Password Baru"
				name="password"
				type="password"
				autocomplete="new-password"
				placeholder="Minimal 8 karakter"
				required
				bind:value={password}
			/>
			<Input
				label="Konfirmasi Password Baru"
				name="confirmPassword"
				type="password"
				autocomplete="new-password"
				placeholder="Ulangi password baru"
				required
				bind:value={confirmPassword}
			/>
			<Button type="submit" variant="primary" class="w-full" {loading}>
				Simpan Password
			</Button>
		</form>
	</Card>
</div>
