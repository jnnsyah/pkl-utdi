<script lang="ts">
	import { ChevronDown, Check } from 'lucide-svelte';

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
		id?: string;
		value?: string;
		class?: string;
	}

	let {
		label,
		error,
		options,
		placeholder = 'Pilih...',
		disabled = false,
		id,
		value = $bindable(''),
		class: className = ''
	}: Props = $props();

	let open = $state(false);
	let containerEl: HTMLDivElement | undefined = $state();

	const fallbackId = `select-${Math.random().toString(36).slice(2, 9)}`;
	const selectId = $derived(id ?? fallbackId);
	const selectedLabel = $derived(options.find((o) => o.value === value)?.label);

	function selectOption(val: string) {
		value = val;
		open = false;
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

	<button
		id={selectId}
		type="button"
		{disabled}
		aria-haspopup="listbox"
		aria-expanded={open}
		onclick={() => !disabled && (open = !open)}
		class="flex h-9 w-full items-center justify-between rounded-md border bg-white px-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 {error
			? 'border-rose-400 focus-visible:ring-rose-500'
			: open
				? 'border-zinc-300 ring-2 ring-blue-500/20'
				: 'border-zinc-200 hover:border-zinc-300'}"
	>
		<span class={selectedLabel ? 'text-zinc-900' : 'text-zinc-400'}>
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
			class="absolute top-full right-0 left-0 z-40 mt-1 max-h-56 overflow-y-auto rounded-md border border-zinc-200 bg-white p-1 shadow-sm"
		>
			{#each options as opt (opt.value)}
				<button
					type="button"
					role="option"
					aria-selected={opt.value === value}
					onclick={() => selectOption(opt.value)}
					class="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-sm transition-colors {opt.value ===
					value
						? 'bg-zinc-100 font-medium text-zinc-900'
						: 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'}"
				>
					<span>{opt.label}</span>
					{#if opt.value === value}
						<Check class="h-3.5 w-3.5 text-zinc-600" strokeWidth={1.75} />
					{/if}
				</button>
			{/each}
		</div>
	{/if}

	{#if error}
		<p class="text-xs text-rose-600">{error}</p>
	{/if}
</div>
