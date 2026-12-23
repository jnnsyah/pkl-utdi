<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		label?: string;
		error?: string;
		value?: string;
	}

	let {
		label,
		error,
		id,
		value = $bindable(''),
		class: className = '',
		...rest
	}: Props = $props();

	const fallbackId = `input-${Math.random().toString(36).slice(2, 9)}`;
	const inputId = $derived(id ?? fallbackId);
</script>

<div class="flex flex-col gap-1.5">
	{#if label}
		<label for={inputId} class="text-xs font-medium text-zinc-700">
			{label}
		</label>
	{/if}
	<input
		id={inputId}
		bind:value
		class="h-9 w-full rounded-md border bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 {error
			? 'border-red-500 focus-visible:ring-red-600'
			: 'border-zinc-200 hover:border-zinc-300'} {className}"
		{...rest}
	/>
	{#if error}
		<p class="text-xs text-red-600">{error}</p>
	{/if}
</div>
