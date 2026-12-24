<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import SideNavbar from '$lib/components/layout/SideNavbar.svelte';
	import GlobalSearch from '$lib/components/layout/GlobalSearch.svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: import('svelte').Snippet } = $props();
	let searchOpen = $state(false);
	let headerHidden = $state(false);
	let mainEl: HTMLElement | undefined = $state();

	const routeLabels: Record<string, string> = {
		sekolah: 'Sekolah',
		jurusan: 'Jurusan',
		batch: 'Batch',
		siswa: 'Siswa',
		mentor: 'Mentor & User',
		'audit-log': 'Audit Log',
		profil: 'Profil'
	};

	const breadcrumbs = $derived.by(() => {
		const segments = page.url.pathname.split('/').filter(Boolean);
		if (segments.length === 0) return [{ label: 'Ringkasan', href: '/' }];
		return segments.map((seg, i) => ({
			label: routeLabels[seg] ?? decodeURIComponent(seg).replace(/-/g, ' '),
			href: '/' + segments.slice(0, i + 1).join('/')
		}));
	});

	$effect(() => {
		// Re-observe when route changes
		const _pathname = page.url.pathname;
		void _pathname;

		headerHidden = false;
		if (!mainEl) return;

		let observer: IntersectionObserver | undefined;
		const raf = requestAnimationFrame(() => {
			const headerEl = mainEl?.querySelector('[data-page-header]');
			if (!headerEl) {
				headerHidden = false;
				return;
			}

			observer = new IntersectionObserver(
				([entry]) => {
					headerHidden = !entry.isIntersecting && entry.boundingClientRect.top < 0;
				},
				{ threshold: 0, rootMargin: '-12px 0px 0px 0px' }
			);
			observer.observe(headerEl);
		});

		return () => {
			cancelAnimationFrame(raf);
			observer?.disconnect();
		};
	});

	onMount(() => {
		function handleKeydown(e: KeyboardEvent) {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
				e.preventDefault();
				searchOpen = !searchOpen;
			}
		}
		window.addEventListener('keydown', handleKeydown);
		return () => window.removeEventListener('keydown', handleKeydown);
	});
</script>

<div class="flex min-h-screen bg-[#fafafa] text-zinc-900">
	<SideNavbar user={data.user} onOpenSearch={() => (searchOpen = true)} />

	<main bind:this={mainEl} class="min-w-0 flex-1 px-5 pt-14 pb-10 sm:px-8 lg:px-8 lg:pt-8">
		<div class="pointer-events-none sticky top-4 z-30 h-0">
			<nav
				aria-label="Breadcrumb"
				aria-hidden={!headerHidden}
				class="inline-flex items-center gap-1.5 rounded-md bg-[#fafafa]/90 px-2 py-1 text-xs text-zinc-500 backdrop-blur-[2px] transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] {headerHidden
					? 'pointer-events-auto translate-y-0 opacity-100'
					: 'pointer-events-none translate-y-3 opacity-0'}"
			>
				{#each breadcrumbs as crumb, i (crumb.href)}
					{#if i > 0}
						<span class="text-zinc-300">/</span>
					{/if}
					{#if i === breadcrumbs.length - 1}
						<span class="font-semibold tracking-tight text-zinc-900">{crumb.label}</span>
					{:else}
						<a href={crumb.href} class="transition-colors hover:text-zinc-900">{crumb.label}</a>
					{/if}
				{/each}
			</nav>
		</div>

		<div class="mx-auto max-w-6xl">
			{@render children()}
		</div>
	</main>
</div>

<GlobalSearch open={searchOpen} userRole={data.user.role} onClose={() => (searchOpen = false)} />
