<script lang="ts">
	import { goto } from '$app/navigation';
	import { Search, X, Building2, Users, UserCheck } from 'lucide-svelte';
	import { searchMenus, type UserRole } from '$lib/navigation';

	interface SearchResultItem {
		type: 'student' | 'school' | 'mentor';
		id: string;
		title: string;
		subtitle: string;
		meta?: string;
	}

	interface Props {
		open: boolean;
		userRole: UserRole;
		onClose: () => void;
	}

	let { open, userRole, onClose }: Props = $props();

	let query = $state('');
	let loading = $state(false);
	let results = $state<SearchResultItem[]>([]);
	let inputEl: HTMLInputElement | undefined = $state();
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	const menuResults = $derived(searchMenus(query, userRole));

	$effect(() => {
		if (open) {
			query = '';
			results = [];
			loading = false;
			setTimeout(() => inputEl?.focus(), 20);
		}
	});

	function handleInput(value: string) {
		query = value;
		if (debounceTimer) clearTimeout(debounceTimer);
		const trimmed = value.trim();
		if (trimmed.length < 2) {
			results = [];
			loading = false;
			return;
		}

		loading = true;
		debounceTimer = setTimeout(async () => {
			try {
				const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
				if (res.ok) {
					const data = await res.json();
					results = data.results ?? [];
				}
			} catch {
				results = [];
			} finally {
				loading = false;
			}
		}, 180);
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			onClose();
		}
	}

	function navigateTo(href: string) {
		onClose();
		goto(href);
	}

	function getResultHref(item: SearchResultItem): string {
		if (item.type === 'school') return `/sekolah/${item.id}`;
		if (item.type === 'student') return `/siswa/${item.id}`;
		return `/mentor?q=${encodeURIComponent(item.title)}`;
	}

	const typeLabels: Record<SearchResultItem['type'], string> = {
		student: 'Siswa',
		school: 'Sekolah',
		mentor: 'Mentor'
	};
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-start justify-center bg-zinc-950/25 px-4 pt-20 backdrop-blur-[1px]"
		role="dialog"
		aria-modal="true"
		aria-label="Pencarian cepat"
		tabindex="-1"
		onkeydown={handleKeydown}
	>
		<div
			class="fixed inset-0"
			onclick={onClose}
			aria-hidden="true"
		></div>

		<div
			class="relative z-10 w-full max-w-lg overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm"
		>
			<div class="flex items-center gap-2.5 border-b border-zinc-200 px-3.5 py-2.5">
				<Search class="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.5} />
				<input
					bind:this={inputEl}
					type="text"
					value={query}
					oninput={(e) => handleInput(e.currentTarget.value)}
					placeholder="Cari menu, nama siswa, NISN, email, sekolah, atau NIM mentor..."
					class="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
				/>
				<button
					type="button"
					onclick={onClose}
					aria-label="Tutup pencarian"
					class="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
				>
					<X class="h-4 w-4" strokeWidth={1.5} />
				</button>
			</div>

			<div class="max-h-80 overflow-y-auto p-2">
				{#if query.trim().length < 2}
					<p class="px-3 py-6 text-center text-xs text-zinc-500">
						Ketik minimal 2 karakter untuk mencari.
					</p>
				{:else if loading && menuResults.length === 0 && results.length === 0}
					<p class="px-3 py-6 text-center text-xs text-zinc-500">Mencari...</p>
				{:else if !loading && menuResults.length === 0 && results.length === 0}
					<p class="px-3 py-6 text-center text-xs text-zinc-500">
						Tidak ada hasil untuk "{query}".
					</p>
				{:else}
					<ul class="space-y-0.5">
						{#each menuResults as item (item.href)}
							<li>
								<button
									type="button"
									onclick={() => navigateTo(item.href)}
									class="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-zinc-50"
								>
									<div class="flex min-w-0 items-center gap-2.5">
										<item.icon class="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.5} />
										<div class="min-w-0">
											<p class="truncate text-sm font-medium text-zinc-900">{item.label}</p>
											{#if item.subtitle}
												<p class="truncate text-xs text-zinc-500">{item.subtitle}</p>
											{/if}
										</div>
									</div>
									<div class="flex shrink-0 items-center gap-2">
										<span class="font-mono text-[11px] text-zinc-500">{item.href}</span>
										<span class="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
											Menu
										</span>
									</div>
								</button>
							</li>
						{/each}

						{#each results as item (`${item.type}-${item.id}`)}
							<li>
								<button
									type="button"
									onclick={() => navigateTo(getResultHref(item))}
									class="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-zinc-50"
								>
									<div class="flex min-w-0 items-center gap-2.5">
										{#if item.type === 'school'}
											<Building2 class="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.5} />
										{:else if item.type === 'student'}
											<Users class="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.5} />
										{:else}
											<UserCheck class="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.5} />
										{/if}
										<div class="min-w-0">
											<p class="truncate text-sm font-medium text-zinc-900">{item.title}</p>
											<p class="truncate text-xs text-zinc-500">{item.subtitle}</p>
										</div>
									</div>
									<div class="flex shrink-0 items-center gap-2">
										{#if item.meta}
											<span class="font-mono text-[11px] text-zinc-500">{item.meta}</span>
										{/if}
										<span class="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
											{typeLabels[item.type]}
										</span>
									</div>
								</button>
							</li>
						{/each}
					</ul>
					{#if loading}
						<p class="px-3 py-2 text-center text-[11px] text-zinc-400">Mencari data...</p>
					{/if}
				{/if}
			</div>

			<div class="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-3.5 py-2 text-[11px] text-zinc-500">
				<span>Esc untuk menutup</span>
				<span class="font-mono">Ctrl+K / ⌘K</span>
			</div>
		</div>
	</div>
{/if}
