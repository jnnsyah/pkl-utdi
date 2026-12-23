<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { ClipboardPaste, Eye, EyeOff } from 'lucide-svelte';
	import { Button, toast } from '$lib/components/ui/index.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let loading = $state(false);
	let showPassword = $state(false);
	let email = $state('');
	let digits = $state(['', '', '', '', '', '']);
	let otpInputs: Array<HTMLInputElement | null> = $state([null, null, null, null, null, null]);
	let password = $state('');
	let now = $state(Date.now());

	const step = $derived(form?.step ?? data.step ?? 'request');
	const activeEmail = $derived(form?.email ?? data.email ?? email);
	const expiresAt = $derived(form?.expiresAt ?? data.expiresAt ?? 0);
	const resendAt = $derived(form?.resendAt ?? data.resendAt ?? 0);
	const remainingSeconds = $derived(
		expiresAt > 0 ? Math.max(0, Math.floor((expiresAt - now) / 1000)) : 0
	);
	const resendCooldownSeconds = $derived(
		resendAt > 0 ? Math.max(0, Math.ceil((resendAt - now) / 1000)) : 0
	);
	const isExpired = $derived(expiresAt > 0 && remainingSeconds === 0);
	const progressPct = $derived(Math.min(100, Math.max(0, (remainingSeconds / 600) * 100)));
	const countdownLabel = $derived(
		`${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`
	);
	const otp = $derived(digits.join(''));

	$effect(() => {
		const code = page.url.searchParams.get('code');
		if (step === 'verify' && code && digits.every((d) => d === '')) {
			fillFromText(code, 0);
		}
	});

	$effect(() => {
		if (step !== 'verify' || !expiresAt) return;
		now = Date.now();
		const timer = setInterval(() => {
			now = Date.now();
		}, 1000);
		return () => clearInterval(timer);
	});

	function fillFromText(raw: string, startIndex = 0) {
		const cleaned = raw.replace(/\D/g, '').slice(0, 6 - startIndex);
		if (!cleaned) return;
		const next = [...digits];
		for (let i = 0; i < cleaned.length; i++) {
			next[startIndex + i] = cleaned[i];
		}
		digits = next;
		const focusIdx = Math.min(startIndex + cleaned.length, 5);
		otpInputs[focusIdx]?.focus();
	}

	function handleOtpInput(index: number, e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const val = input.value.replace(/\D/g, '');
		if (val.length > 1) {
			fillFromText(val, index);
			return;
		}
		digits[index] = val;
		if (val && index < 5) {
			otpInputs[index + 1]?.focus();
		}
	}

	function handleOtpKeydown(index: number, e: KeyboardEvent) {
		if (e.key === 'Backspace' && !digits[index] && index > 0) {
			digits[index - 1] = '';
			otpInputs[index - 1]?.focus();
		} else if (e.key === 'ArrowLeft' && index > 0) {
			otpInputs[index - 1]?.focus();
		} else if (e.key === 'ArrowRight' && index < 5) {
			otpInputs[index + 1]?.focus();
		}
	}

	function handleOtpPaste(index: number, e: ClipboardEvent) {
		e.preventDefault();
		const text = e.clipboardData?.getData('text') ?? '';
		fillFromText(text, index);
	}

	async function pasteFromClipboard() {
		try {
			const text = await navigator.clipboard.readText();
			const cleaned = text.replace(/\D/g, '');
			if (!cleaned) {
				toast.show('Clipboard tidak berisi kode OTP', 'error');
				return;
			}
			fillFromText(cleaned, 0);
		} catch {
			toast.show('Izin clipboard ditolak. Gunakan Ctrl+V di kotak OTP.', 'error');
		}
	}
</script>

<div class="flex min-h-screen items-center justify-center bg-white px-6">
	<div class="w-full max-w-xs">
		<div class="mb-8">
			<h1 class="text-xl font-semibold tracking-tight text-zinc-900">Lupa Password</h1>
			<p class="mt-1 text-xs text-zinc-500">PKL-Hub · Universitas Teknologi Digital Indonesia</p>
		</div>

		{#if form?.error}
			<p class="mb-5 text-xs text-rose-600" role="alert">
				{form.error}
			</p>
		{/if}

		{#if form?.message}
			<p class="mb-5 text-xs text-emerald-700" role="status">
				{form.message}
			</p>
		{/if}

		{#if step === 'request'}
			<form
				method="POST"
				action="?/requestOtp"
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

				<div class="space-y-3 pt-2">
					<Button type="submit" variant="primary" class="w-full" {loading}>
						Kirim Kode OTP
					</Button>
					<div class="text-center">
						<a href="/login" class="text-xs text-zinc-400 transition-colors hover:text-zinc-700">
							Kembali ke Masuk
						</a>
					</div>
				</div>
			</form>
		{:else}
			<form
				method="POST"
				action="?/resetPassword"
				use:enhance={() => {
					loading = true;
					return async ({ update }) => {
						loading = false;
						await update();
					};
				}}
				class="space-y-5"
			>
				<input type="hidden" name="email" value={activeEmail} />
				<input type="hidden" name="otp" value={otp} />
				<input type="hidden" name="expiresAt" value={expiresAt} />

				<div>
					<div class="flex items-center justify-between">
						<span class="block text-xs font-medium text-zinc-500">Kode OTP (6 digit)</span>
						<button
							type="button"
							onclick={pasteFromClipboard}
							class="inline-flex items-center gap-1 text-xs text-zinc-400 transition-colors hover:text-zinc-700"
						>
							<ClipboardPaste class="h-3 w-3" strokeWidth={1.5} />
							Tempel
						</button>
					</div>
					<div class="mt-2 grid grid-cols-6 gap-2">
						{#each digits as digit, i (i)}
							<input
								bind:this={otpInputs[i]}
								type="text"
								inputmode="numeric"
								maxlength={6}
								autocomplete={i === 0 ? 'one-time-code' : 'off'}
								value={digit}
								oninput={(e) => handleOtpInput(i, e)}
								onkeydown={(e) => handleOtpKeydown(i, e)}
								onpaste={(e) => handleOtpPaste(i, e)}
								aria-label={`Digit OTP ${i + 1}`}
								class="h-10 w-full border-0 border-b border-zinc-200 bg-transparent text-center font-mono text-lg font-medium text-zinc-900 tabular-nums focus:border-zinc-800 focus:outline-none"
							/>
						{/each}
					</div>
					{#if expiresAt > 0}
						<div class="mt-2.5 space-y-1.5">
							<div class="h-0.5 w-full overflow-hidden rounded-full bg-zinc-100">
								<div
									class="h-full transition-all duration-1000 {isExpired
										? 'bg-rose-400'
										: 'bg-zinc-400'}"
									style="width: {progressPct}%"
								></div>
							</div>
							<p class="text-xs {isExpired ? 'text-rose-600' : 'text-zinc-500'}">
								{#if isExpired}
									Kode OTP kedaluwarsa. Silakan kirim ulang.
								{:else}
									Berlaku selama <span class="font-mono font-medium text-zinc-700 tabular-nums"
										>{countdownLabel}</span
									>
								{/if}
							</p>
						</div>
					{/if}
				</div>

				<div>
					<label for="password" class="block text-xs font-medium text-zinc-500">Password Baru</label>
					<div class="relative mt-1">
						<input
							id="password"
							name="password"
							type={showPassword ? 'text' : 'password'}
							autocomplete="new-password"
							placeholder="Minimal 8 karakter"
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
					<Button
						type="submit"
						variant="primary"
						class="w-full"
						disabled={otp.length !== 6 || isExpired}
						{loading}
					>
						Simpan Password Baru
					</Button>
					<div class="flex items-center justify-between text-xs">
						<div class="flex items-center gap-3">
							<button
								type="submit"
								formaction="?/requestOtp"
								formnovalidate
								disabled={resendCooldownSeconds > 0 || loading}
								class="transition-colors {resendCooldownSeconds > 0
									? 'cursor-not-allowed text-zinc-300'
									: 'text-zinc-500 hover:text-zinc-800'}"
							>
								{#if resendCooldownSeconds > 0}
									Kirim ulang ({resendCooldownSeconds}d)
								{:else}
									Kirim ulang OTP
								{/if}
							</button>
							<span class="text-zinc-300">·</span>
							<button
								type="submit"
								formaction="?/cancelOtp"
								formnovalidate
								class="text-zinc-400 transition-colors hover:text-zinc-700"
							>
								Ganti email
							</button>
						</div>
						<a href="/login" class="text-zinc-400 transition-colors hover:text-zinc-700">
							Kembali ke Masuk
						</a>
					</div>
				</div>
			</form>
		{/if}
	</div>
</div>
