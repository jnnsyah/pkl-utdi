<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	interface Props extends HTMLTextareaAttributes {
		label?: string;
		error?: string;
		value?: string;
	}

	let {
		label,
		error,
		id,
		rows = 3,
		value = $bindable(''),
		class: className = '',
		...rest
	}: Props = $props();

	const fallbackId = `textarea-${Math.random().toString(36).slice(2, 9)}`;
	const textareaId = $derived(id ?? fallbackId);
</script>

<div class="flex flex-col gap-1.5">
	{#if label}
		<label for={textareaId} class="text-xs font-medium text-zinc-700">
			{label}
		</label>
	{/if}
	<textarea
		id={textareaId}
		{rows}
		bind:value
		class="w-full rounded-md border bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 {error
			? 'border-red-500 focus-visible:ring-red-600'
			: 'border-zinc-200 hover:border-zinc-300'} {className}"
		{...rest}
	></textarea>
	{#if error}
		<p class="text-xs text-red-600">{error}</p>
	{/if}
</div>
