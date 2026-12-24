<script lang="ts">
	import { enhance } from '$app/forms';
	import { animate, createScope, stagger, svg } from 'animejs';
	import { Eye, EyeOff } from 'lucide-svelte';
	import { Button } from '$lib/components/ui/index.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let loading = $state(false);
	let showPassword = $state(false);
	let email = $state('');
	let password = $state('');

	$effect(() => {
		if (data.prefillEmail && !email) {
			email = data.prefillEmail;
		}
	});
	let containerEl: HTMLDivElement | undefined = $state();
	let formEl: HTMLFormElement | undefined = $state();
	let emailFocusEl: HTMLSpanElement | undefined = $state();
	let passwordFocusEl: HTMLSpanElement | undefined = $state();

	const errorMessage = $derived(form?.error ?? data.oauthError);

	$effect(() => {
		if (!containerEl) return;
		const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (prefersReduced) return;

		const scope = createScope({ root: containerEl }).add(() => {
			animate(svg.createDrawable('.holo-draw'), {
				draw: ['0 0', '0 1'],
				duration: 700,
				delay: stagger(90),
				ease: 'outCubic'
			});

			const orbitEl = containerEl?.querySelector('#holo-orbit-path');
			if (orbitEl) {
				const motion = svg.createMotionPath(orbitEl as SVGGeometryElement);
				animate('.holo-satellite', {
					translateX: motion.translateX,
					translateY: motion.translateY,
					opacity: [0, 1],
					duration: 7000,
					ease: 'linear',
					loop: true
				});
			}

			animate('.holo-ring-x', {
				rotate: 360,
				duration: 12000,
				ease: 'linear',
				loop: true
			});

			animate('.holo-ring-y', {
				rotate: -360,
				duration: 16000,
				ease: 'linear',
				loop: true
			});
		});

		return () => scope.revert();
	});

	$effect(() => {
		if (!errorMessage || !formEl) return;
		const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (prefersReduced) return;

		animate(formEl, {
			translateX: [-6, 6, -4, 4, 0],
			duration: 280,
			ease: 'outQuad'
		});
	});

	function animateLine(el: HTMLSpanElement | undefined, active: boolean) {
		if (!el) return;
		animate(el, {
			scaleX: active ? 1 : 0,
			duration: 200,
			ease: 'outCubic'
		});
	}
</script>

<div
	bind:this={containerEl}
	class="flex min-h-screen items-center justify-center bg-white px-6"
>
	<div class="w-full max-w-xs">
		<div class="login-stagger mb-8 flex items-center gap-3.5">
			<div
				class="relative flex h-10 w-10 shrink-0 items-center justify-center"
				aria-hidden="true"
			>
				<svg
					class="h-10 w-10 overflow-visible"
					viewBox="0 0 40 40"
					fill="none"
				>
					<defs>
						<linearGradient
							id="holo-stroke"
							x1="0%"
							y1="0%"
							x2="100%"
							y2="100%"
						>
							<stop offset="0%" stop-color="#a1a1aa" />
							<stop offset="45%" stop-color="#93c5fd" />
							<stop offset="75%" stop-color="#c4b5fd" />
							<stop offset="100%" stop-color="#a1a1aa" />
						</linearGradient>
					</defs>
					<circle
						class="holo-draw"
						cx="20"
						cy="20"
						r="15"
						stroke="url(#holo-stroke)"
						stroke-width="1"
						stroke-opacity="0.7"
					/>
					<ellipse
						id="holo-orbit-path"
						class="holo-draw holo-ring-x origin-center"
						cx="20"
						cy="20"
						rx="15"
						ry="6"
						stroke="url(#holo-stroke)"
						stroke-width="1"
						stroke-opacity="0.85"
					/>
					<ellipse
						class="holo-draw holo-ring-y origin-center"
						cx="20"
						cy="20"
						rx="6"
						ry="15"
						stroke="url(#holo-stroke)"
						stroke-width="1"
						stroke-opacity="0.85"
					/>
					<circle cx="20" cy="20" r="2" fill="url(#holo-stroke)" />
					<circle
						class="holo-satellite opacity-0"
						cx="0"
						cy="0"
						r="1.75"
						fill="#93c5fd"
					/>
				</svg>
			</div>
			<div>
				<h1 class="text-xl font-semibold tracking-tight text-zinc-900">
					PKL-Hub
				</h1>
				<p class="mt-0.5 text-xs text-zinc-500">
					Universitas Teknologi Digital Indonesia
				</p>
			</div>
		</div>

		{#if errorMessage}
			<p class="mb-5 text-xs text-rose-600" role="alert">
				{errorMessage}
			</p>
		{/if}

		<a
			href="/auth/google"
			class="login-stagger flex h-9 w-full items-center justify-center gap-2 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900"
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

		<div class="login-stagger my-5 flex items-center gap-3">
			<span class="h-px flex-1 bg-zinc-200"></span>
			<span class="text-xs text-zinc-400">atau</span>
			<span class="h-px flex-1 bg-zinc-200"></span>
		</div>

		<form
			bind:this={formEl}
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
			<div class="login-stagger relative">
				<label
					for="email"
					class="block text-xs font-medium text-zinc-500"
				>
					Email
				</label>
				<input
					id="email"
					name="email"
					type="email"
					autocomplete="email"
					placeholder="nama@utdi.ac.id"
					required
					bind:value={email}
					onfocus={() => animateLine(emailFocusEl, true)}
					onblur={() => animateLine(emailFocusEl, false)}
					class="mt-1 block w-full border-0 border-b border-zinc-200 bg-transparent px-0 py-2 text-sm text-zinc-900 placeholder:text-zinc-300 focus:outline-none"
				/>
				<span
					bind:this={emailFocusEl}
					class="pointer-events-none absolute right-0 bottom-0 left-0 h-px origin-center scale-x-0 bg-zinc-800"
				></span>
			</div>

			<div class="login-stagger relative">
				<label
					for="password"
					class="block text-xs font-medium text-zinc-500"
				>
					Password
				</label>
				<div class="relative mt-1">
					<input
						id="password"
						name="password"
						type={showPassword ? "text" : "password"}
						autocomplete="current-password"
						placeholder="••••••••"
						required
						bind:value={password}
						onfocus={() => animateLine(passwordFocusEl, true)}
						onblur={() => animateLine(passwordFocusEl, false)}
						class="block w-full border-0 border-b border-zinc-200 bg-transparent py-2 pr-8 pl-0 text-sm text-zinc-900 placeholder:text-zinc-300 focus:outline-none"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute top-1/2 right-0 -translate-y-1/2 p-1 text-zinc-400 transition-colors hover:text-zinc-700"
						aria-label={showPassword
							? "Sembunyikan password"
							: "Lihat password"}
					>
						{#if showPassword}
							<EyeOff class="h-4 w-4" strokeWidth={1.5} />
						{:else}
							<Eye class="h-4 w-4" strokeWidth={1.5} />
						{/if}
					</button>
				</div>
				<span
					bind:this={passwordFocusEl}
					class="pointer-events-none absolute right-0 bottom-0 left-0 h-px origin-center scale-x-0 bg-zinc-800"
				></span>
			</div>

			<div class="login-stagger space-y-3 pt-2">
				<Button
					type="submit"
					variant="primary"
					class="w-full"
					{loading}
				>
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
