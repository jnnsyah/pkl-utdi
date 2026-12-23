<script lang="ts">
	import Skeleton from './Skeleton.svelte';

	interface Props {
		rows?: number;
		cols?: number;
		total?: number;
		pageSize?: number;
	}

	let { rows = 5, cols = 4, total, pageSize = 10 }: Props = $props();
	const showPagination = $derived((total ?? rows) > pageSize);
	const displayRows = $derived(Math.min(rows, pageSize));
</script>

<div class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
	<div class="flex items-center gap-4 border-b border-zinc-200 bg-zinc-50 px-4 py-2.5">
		{#each Array(cols) as _}
			<Skeleton class="h-3 w-20" />
		{/each}
	</div>
	<div class="divide-y divide-zinc-200">
		{#each Array(displayRows) as _}
			<div class="flex h-11 items-center gap-4 px-4">
				{#each Array(cols) as _, c}
					<Skeleton class="h-3.5 {c === 0 ? 'w-24' : 'w-32'}" />
				{/each}
			</div>
		{/each}
	</div>
	{#if showPagination}
		<div class="flex items-center justify-between border-t border-zinc-200 bg-zinc-50/60 px-4 py-2.5">
			<Skeleton class="h-3 w-24" />
			<div class="flex items-center gap-1.5">
				<Skeleton class="h-7 w-7 rounded-md" />
				<Skeleton class="h-3 w-10" />
				<Skeleton class="h-7 w-7 rounded-md" />
			</div>
		</div>
	{/if}
</div>
