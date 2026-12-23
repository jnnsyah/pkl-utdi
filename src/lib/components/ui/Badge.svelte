<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		mono?: boolean;
		class?: string;
		children: Snippet;
	}

	let { mono = false, class: className = '', children }: Props = $props();
</script>

<span
	class="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-700 {mono
		? 'font-mono tabular-nums'
		: ''} {className}"
>
	{@render children()}
</span>
