<script lang="ts">
	import { ChevronDown, Check, Search } from 'lucide-svelte';

	interface Option {
		value: string;
		label: string;
	}

	interface Props {
		label?: string;
		error?: string;
		options: Option[];
		placeholder?: string;
		disabled?: boolean;
		size?: 'sm' | 'md';
		id?: string;
		name?: string;
		ariaLabel?: string;
		value?: string;
		onchange?: (value: string) => void;
		class?: string;
	}

	let {
		label,
		error,
		options,
		placeholder = 'Pilih...',
		disabled = false,
		size = 'md',
		id,
		name,
		ariaLabel,
		value = $bindable(''),
		onchange,
		class: className = ''
	}: Props = $props();

	let open = $state(false);
	let search = $state('');
	let containerEl: HTMLDivElement | undefined = $state();
	let searchInputEl: HTMLInputElement | undefined = $state();

	const fallbackId = $props.id();
	const selectId = $derived(id ?? fallbackId);
	const selectedLabel = $derived(options.find((o) => o.value === value)?.label);
	const showSearch = $derived(options.length > 6);
	const filteredOptions = $derived.by(() => {
		const q = search.trim().toLowerCase();
		if (!showSearch || !q) return options;
		return options.filter((o) => o.label.toLowerCase().includes(q));
	});

	$effect(() => {
		if (open && showSearch) {
			queueMicrotask(() => searchInputEl?.focus());
		} else if (!open) {
			search = '';
		}
	});

	function selectOption(val: string) {
		value = val;
		open = false;
		onchange?.(val);
	}

	function handleWindowClick(e: MouseEvent) {
		if (open && containerEl && !containerEl.contains(e.target as Node)) {
			open = false;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) {
			open = false;
		}
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div bind:this={containerEl} class="relative flex flex-col gap-1.5 {className}">
	{#if label}
		<label for={selectId} class="text-xs font-medium text-zinc-700">
			{label}
		</label>
	{/if}

	{#if name}
		<input type="hidden" {name} {value} />
	{/if}

	<button
		id={selectId}
		type="button"
		{disabled}
		aria-label={ariaLabel}
		aria-haspopup="listbox"
		aria-expanded={open}
		onclick={() => !disabled && (open = !open)}
		class="flex w-full items-center justify-between gap-2 rounded-md border bg-white text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 {size ===
		'sm'
			? 'h-8 px-2.5 text-xs'
			: 'h-9 px-3 text-sm'} {error
			? 'border-rose-400 focus-visible:ring-rose-500'
			: open
				? 'border-zinc-300 ring-2 ring-blue-500/20'
				: 'border-zinc-200 hover:border-zinc-300'}"
	>
		<span class="truncate {selectedLabel ? 'text-zinc-900' : 'text-zinc-400'}">
			{selectedLabel ?? placeholder}
		</span>
		<ChevronDown
			class="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-150 {open
				? 'rotate-180'
				: ''}"
			strokeWidth={1.5}
		/>
	</button>

	{#if open}
		<div
			role="listbox"
			class="absolute top-full left-0 z-40 mt-1 max-h-64 min-w-full overflow-y-auto rounded-md border border-zinc-200 bg-white p-1 shadow-sm"
		>
			{#if showSearch}
				<div class="sticky top-0 z-10 -mx-1 -mt-1 mb-1 border-b border-zinc-100 bg-white p-1.5">
					<div class="relative">
						<Search
							class="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
							strokeWidth={1.5}
						/>
						<input
							bind:this={searchInputEl}
							type="text"
							bind:value={search}
							placeholder="Cari..."
							aria-label="Cari opsi"
							class="h-7 w-full rounded border border-zinc-200 bg-zinc-50/70 pr-2 pl-7 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-300 focus:bg-white focus:outline-none"
						/>
					</div>
				</div>
			{/if}

			{#if filteredOptions.length === 0}
				<p class="px-2.5 py-3 text-center text-xs text-zinc-400">Tidak ditemukan</p>
			{:else}
				{#each filteredOptions as opt (opt.value)}
					<button
						type="button"
						role="option"
						aria-selected={opt.value === value}
						onclick={() => selectOption(opt.value)}
						class="flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left whitespace-nowrap transition-colors {size ===
						'sm'
							? 'text-xs'
							: 'text-sm'} {opt.value === value
							? 'bg-zinc-100 font-medium text-zinc-900'
							: 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'}"
					>
						<span class="truncate">{opt.label}</span>
						{#if opt.value === value}
							<Check class="h-3.5 w-3.5 text-zinc-600" strokeWidth={1.75} />
						{/if}
					</button>
				{/each}
			{/if}
		</div>
	{/if}

	{#if error}
		<p class="text-xs text-rose-600">{error}</p>
	{/if}
</div>
