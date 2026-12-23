<script lang="ts">
	import { enhance } from '$app/forms';
	import { Eye, EyeOff } from 'lucide-svelte';
	import { Button } from '$lib/components/ui/index.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let loading = $state(false);
	let showPassword = $state(false);
	let email = $state('');
	let password = $state('');

	const errorMessage = $derived(form?.error ?? data.oauthError);
</script>

<div class="flex min-h-screen items-center justify-center bg-white px-6">
	<div class="w-full max-w-xs">
		<div class="mb-8">
			<h1 class="text-xl font-semibold tracking-tight text-zinc-900">PKL-Hub</h1>
			<p class="mt-1 text-xs text-zinc-500">Universitas Teknologi Digital Indonesia</p>
		</div>

		{#if errorMessage}
			<p class="mb-5 text-xs text-rose-600" role="alert">
				{errorMessage}
			</p>
		{/if}

		<a
			href="/auth/google"
			class="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900"
		>
			<svg class="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
				<path
					fill="#4285F4"
					d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
				/>
				<path
					fill="#34A853"
					d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
				/>
				<path
					fill="#FBBC05"
					d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
				/>
				<path
					fill="#EA4335"
					d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
				/>
			</svg>
			Masuk dengan Google
		</a>

		<div class="my-5 flex items-center gap-3">
			<span class="h-px flex-1 bg-zinc-200"></span>
			<span class="text-xs text-zinc-400">atau</span>
			<span class="h-px flex-1 bg-zinc-200"></span>
		</div>

		<form
			method="POST"
			use:enhance={() => {
				loading = true;
				return async ({ update }) => {
					loading = false;
					await update();
				};
			}}
			class="space-y-5"
		>
			<div>
				<label for="email" class="block text-xs font-medium text-zinc-500">Email</label>
				<input
					id="email"
					name="email"
					type="email"
					autocomplete="email"
					placeholder="nama@utdi.ac.id"
					required
					bind:value={email}
					class="mt-1 block w-full border-0 border-b border-zinc-200 bg-transparent px-0 py-2 text-sm text-zinc-900 placeholder:text-zinc-300 focus:border-zinc-800 focus:outline-none"
				/>
			</div>

			<div>
				<label for="password" class="block text-xs font-medium text-zinc-500">Password</label>
				<div class="relative mt-1">
					<input
						id="password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						autocomplete="current-password"
						placeholder="••••••••"
						required
						bind:value={password}
						class="block w-full border-0 border-b border-zinc-200 bg-transparent py-2 pr-8 pl-0 text-sm text-zinc-900 placeholder:text-zinc-300 focus:border-zinc-800 focus:outline-none"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute top-1/2 right-0 -translate-y-1/2 p-1 text-zinc-400 transition-colors hover:text-zinc-700"
						aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
					>
						{#if showPassword}
							<EyeOff class="h-4 w-4" strokeWidth={1.5} />
						{:else}
							<Eye class="h-4 w-4" strokeWidth={1.5} />
						{/if}
					</button>
				</div>
			</div>

			<div class="space-y-3 pt-2">
				<Button type="submit" variant="primary" class="w-full" {loading}>
					Masuk
				</Button>
				<div class="text-center">
					<a
						href="/lupa-password"
						class="text-xs text-zinc-400 transition-colors hover:text-zinc-700"
					>
						Lupa password?
					</a>
				</div>
			</div>
		</form>
	</div>
</div>
