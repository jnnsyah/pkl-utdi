<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		padding?: 'none' | 'sm' | 'md';
		class?: string;
		children: Snippet;
	}

	let { padding = 'md', class: className = '', children }: Props = $props();

	const paddings = {
		none: '',
		sm: 'p-4',
		md: 'p-5'
	};
</script>

<div class="rounded-lg border border-zinc-200 bg-white {paddings[padding]} {className}">
	{@render children()}
</div>
