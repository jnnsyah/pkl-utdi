<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		message: string;
		action?: Snippet;
	}

	let { message, action }: Props = $props();
</script>

<div
	class="flex flex-col items-center justify-center rounded-lg border border-zinc-200 bg-white px-6 py-12 text-center"
>
	<p class="text-sm text-zinc-500">{message}</p>
	{#if action}
		<div class="mt-4">
			{@render action()}
		</div>
	{/if}
</div>
