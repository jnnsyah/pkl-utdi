<script lang="ts">
	import { page } from '$app/state';
	import {
		LayoutDashboard,
		Building2,
		Layers,
		GraduationCap,
		Users,
		UserCheck,
		ScrollText,
		Search,
		LogOut,
		PanelLeftClose,
		PanelLeftOpen,
		Menu,
		X
	} from 'lucide-svelte';

	export interface NavUser {
		id: string;
		nama: string;
		email: string;
		role: 'ADMIN' | 'MENTOR' | 'SISWA';
	}

	interface NavItem {
		label: string;
		href: string;
		icon: typeof LayoutDashboard;
		soon?: boolean;
	}

	interface Props {
		user: NavUser;
		onOpenSearch: () => void;
	}

	let { user, onOpenSearch }: Props = $props();

	let collapsed = $state(false);
	let hovered = $state(false);
	let mobileOpen = $state(false);

	const isCollapsed = $derived(collapsed && !hovered);
	const isHoverExpanded = $derived(collapsed && hovered);

	const adminMainNav: NavItem[] = [
		{ label: 'Ringkasan', href: '/', icon: LayoutDashboard },
		{ label: 'Sekolah', href: '/sekolah', icon: Building2 },
		{ label: 'Jurusan', href: '/jurusan', icon: GraduationCap },
		{ label: 'Batch', href: '/batch', icon: Layers },
		{ label: 'Siswa', href: '/siswa', icon: Users, soon: true },
		{ label: 'Mentor & User', href: '/mentor', icon: UserCheck, soon: true }
	];

	const adminSystemNav: NavItem[] = [
		{ label: 'Audit Log', href: '/audit-log', icon: ScrollText, soon: true }
	];

	const mentorMainNav: NavItem[] = [
		{ label: 'Ringkasan', href: '/', icon: LayoutDashboard },
		{ label: 'Batch Berjalan', href: '/batch', icon: Layers },
		{ label: 'Siswa', href: '/siswa', icon: Users, soon: true }
	];

	const mainNav = $derived(user.role === 'ADMIN' ? adminMainNav : mentorMainNav);
	const systemNav = $derived(user.role === 'ADMIN' ? adminSystemNav : []);

	function isActive(href: string): boolean {
		const pathname = page.url.pathname;
		if (href === '/') return pathname === '/';
		return pathname === href || pathname.startsWith(href + '/');
	}
</script>

<!-- Mobile floating trigger (no top bar on desktop) -->
<button
	type="button"
	onclick={() => (mobileOpen = true)}
	aria-label="Buka menu navigasi"
	class="fixed top-3.5 left-3.5 z-40 inline-flex h-9 w-9 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 shadow-xs transition-colors hover:bg-zinc-50 lg:hidden"
>
	<Menu class="h-4 w-4" strokeWidth={1.5} />
</button>

<!-- Mobile backdrop -->
{#if mobileOpen}
	<div
		class="fixed inset-0 z-40 bg-zinc-950/20 backdrop-blur-[1px] transition-opacity lg:hidden"
		onclick={() => (mobileOpen = false)}
		aria-hidden="true"
	></div>
{/if}

<!-- Desktop layout spacer so hover-expand doesn't reflow page content -->
<div
	class="hidden shrink-0 transition-[width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block {collapsed
		? 'w-[60px]'
		: 'w-60'}"
>
	<!-- Spacer -->
</div>

<!-- Sidebar -->
<aside
	onmouseenter={() => {
		if (collapsed) hovered = true;
	}}
	onmouseleave={() => {
		hovered = false;
	}}
	class="fixed inset-y-0 left-0 z-50 flex flex-col border-r border-zinc-200 bg-[#f4f4f5] transition-[width,transform,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] lg:translate-x-0 {isCollapsed
		? 'w-[60px]'
		: 'w-60'} {isHoverExpanded ? 'shadow-md' : ''} {mobileOpen
		? 'translate-x-0'
		: '-translate-x-full'}"
>
	<!-- Top mobile close + Search Trigger -->
	<div class="shrink-0 px-3 pt-4 pb-2">
		<div class="mb-2 flex justify-end lg:hidden">
			<button
				type="button"
				onclick={() => (mobileOpen = false)}
				aria-label="Tutup menu"
				class="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900"
			>
				<X class="h-4 w-4" strokeWidth={1.5} />
			</button>
		</div>

		<button
			type="button"
			onclick={onOpenSearch}
			aria-label="Pencarian cepat"
			class="group relative flex h-8 w-full items-center rounded-md border border-zinc-200/90 bg-white px-2.5 text-left text-xs text-zinc-500 transition-colors duration-150 hover:border-zinc-300 hover:text-zinc-800"
		>
			<Search
				class="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-colors group-hover:text-zinc-700"
				strokeWidth={1.5}
			/>
			<span
				class="flex flex-1 items-center justify-between overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] {isCollapsed
					? 'ml-0 max-w-0 -translate-x-1.5 opacity-0'
					: 'ml-2 max-w-[170px] translate-x-0 opacity-100'}"
			>
				<span class="truncate">Cari cepat...</span>
				<kbd
					class="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500"
				>
					⌘K
				</kbd>
			</span>

			{#if isCollapsed}
				<span
					class="pointer-events-none absolute left-full z-50 ml-2.5 hidden rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 lg:block"
				>
					Cari cepat (⌘K)
				</span>
			{/if}
		</button>
	</div>

	<!-- Route Menu -->
	<nav
		class="flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-3 py-2"
		aria-label="Menu utama"
	>
		<div class="space-y-0.5">
			<div
				class="overflow-hidden px-2.5 text-[11px] font-medium whitespace-nowrap text-zinc-400 transition-[max-height,opacity,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] {isCollapsed
					? 'mb-0 max-h-0 opacity-0'
					: 'mb-1 max-h-5 opacity-100'}"
			>
				Menu
			</div>

			{#each mainNav as item, i (item.href)}
				{@const active = isActive(item.href)}
				{@const Icon = item.icon}
				{#if item.soon}
					<div
						data-nav-item
						style="animation-delay: {i * 28}ms"
						class="nav-enter group relative flex h-8 items-center rounded-md px-2.5 text-[13px] font-medium text-zinc-400 select-none"
					>
						<Icon class="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.5} />
						<span
							class="flex flex-1 items-center justify-between overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] {isCollapsed
								? 'ml-0 max-w-0 -translate-x-1.5 opacity-0'
								: 'ml-2.5 max-w-[165px] translate-x-0 opacity-100'}"
						>
							<span class="truncate">{item.label}</span>
							<span
								class="text-[10px] font-normal text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
							>
								Segera
							</span>
						</span>

						{#if isCollapsed}
							<span
								class="pointer-events-none absolute left-full z-50 ml-2.5 hidden rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 lg:block"
							>
								{item.label} · Segera
							</span>
						{/if}
					</div>
				{:else}
					<a
						data-nav-item
						style="animation-delay: {i * 28}ms"
						href={item.href}
						onclick={() => (mobileOpen = false)}
						class="nav-enter group relative flex h-8 items-center rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 {active
							? 'border border-zinc-200/80 bg-white text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
							: 'border border-transparent text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900'}"
					>
						{#if active}
							<span
								class="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-zinc-900 transition-all duration-200"
								aria-hidden="true"
							></span>
						{/if}
						<Icon
							class="h-4 w-4 shrink-0 transition-colors duration-150 {active
								? 'text-zinc-900'
								: 'text-zinc-500 group-hover:text-zinc-800'}"
							strokeWidth={1.5}
						/>
						<span
							class="overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] {isCollapsed
								? 'ml-0 max-w-0 -translate-x-1.5 opacity-0'
								: 'ml-2.5 max-w-[165px] translate-x-0 opacity-100'}"
						>
							{item.label}
						</span>

						{#if isCollapsed}
							<span
								class="pointer-events-none absolute left-full z-50 ml-2.5 hidden rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 lg:block"
							>
								{item.label}
							</span>
						{/if}
					</a>
				{/if}
			{/each}
		</div>

		{#if systemNav.length > 0}
			<div class="border-t border-zinc-200/80 pt-3">
				<div
					class="overflow-hidden px-2.5 text-[11px] font-medium whitespace-nowrap text-zinc-400 transition-[max-height,opacity,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] {isCollapsed
						? 'mb-0 max-h-0 opacity-0'
						: 'mb-1 max-h-5 opacity-100'}"
				>
					Sistem
				</div>
				<div class="space-y-0.5">
					{#each systemNav as item, i (item.href)}
						{@const Icon = item.icon}
						<div
							data-nav-item
							style="animation-delay: {(mainNav.length + i) * 28}ms"
							class="nav-enter group relative flex h-8 items-center rounded-md px-2.5 text-[13px] font-medium text-zinc-400 select-none"
						>
							<Icon class="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.5} />
							<span
								class="flex flex-1 items-center justify-between overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] {isCollapsed
									? 'ml-0 max-w-0 -translate-x-1.5 opacity-0'
									: 'ml-2.5 max-w-[165px] translate-x-0 opacity-100'}"
							>
								<span class="truncate">{item.label}</span>
								<span
									class="text-[10px] font-normal text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100"
								>
									Segera
								</span>
							</span>

							{#if isCollapsed}
								<span
									class="pointer-events-none absolute left-full z-50 ml-2.5 hidden rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 lg:block"
								>
									{item.label} · Segera
								</span>
							{/if}
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</nav>

	<!-- Bottom Profile + Logout (Tooltip) + Collapse Toggle -->
	<div class="shrink-0 border-t border-zinc-200/80 p-3">
		<div
			class="flex items-center {isCollapsed ? 'flex-col gap-2' : 'justify-between gap-2'}"
		>
			<!-- Profile -->
			<a
				href="/profil"
				onclick={() => (mobileOpen = false)}
				title={isCollapsed ? `${user.nama} (${user.role}) — Profil` : 'Buka profil'}
				aria-label="Profil {user.nama}"
				class="flex min-w-0 items-center rounded-md p-1 transition-colors hover:bg-zinc-200/60 {isCollapsed
					? 'justify-center'
					: 'flex-1'}"
			>
				<div
					class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white text-xs font-semibold text-zinc-800"
				>
					{user.nama.charAt(0).toUpperCase()}
				</div>
				<div
					class="min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] {isCollapsed
						? 'ml-0 max-w-0 -translate-x-1.5 opacity-0'
						: 'ml-2 max-w-[115px] translate-x-0 opacity-100'}"
				>
					<p class="truncate text-xs font-medium text-zinc-900">{user.nama}</p>
					<p class="truncate text-[10px] text-zinc-500">{user.role}</p>
				</div>
			</a>

			<!-- Actions: Logout (with tooltip) + Collapse Toggle -->
			<div class="flex shrink-0 items-center {isCollapsed ? 'flex-col gap-1.5' : 'gap-1'}">
				<form method="POST" action="/logout">
					<button
						type="submit"
						aria-label="Keluar"
						class="group relative inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
					>
						<LogOut class="h-3.5 w-3.5" strokeWidth={1.5} />
						<span
							class="pointer-events-none absolute z-50 rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 {isCollapsed
								? 'left-full ml-2.5'
								: 'bottom-full left-1/2 mb-2 -translate-x-1/2'}"
						>
							Keluar
						</span>
					</button>
				</form>

				<button
					type="button"
					onclick={() => {
						collapsed = !collapsed;
						hovered = false;
					}}
					aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
					class="group relative hidden h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 lg:inline-flex"
				>
					{#if collapsed}
						<PanelLeftOpen class="h-3.5 w-3.5" strokeWidth={1.5} />
					{:else}
						<PanelLeftClose class="h-3.5 w-3.5" strokeWidth={1.5} />
					{/if}
					<span
						class="pointer-events-none absolute z-50 rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 {isCollapsed
							? 'left-full ml-2.5'
							: 'right-0 bottom-full mb-2'}"
					>
						{collapsed ? 'Sematkan terbuka' : 'Ciutkan'}
					</span>
				</button>
			</div>
		</div>
	</div>
</aside>

<style>
	@keyframes nav-enter {
		from {
			opacity: 0;
			transform: translateX(-6px);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}

	.nav-enter {
		animation: nav-enter 280ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}
</style>
