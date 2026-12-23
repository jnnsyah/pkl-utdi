<script lang="ts">
	import { ChevronLeft, ChevronRight } from 'lucide-svelte';

	interface Props {
		page?: number;
		total: number;
		pageSize?: number;
		onchange?: (page: number) => void;
	}

	let { page = $bindable(1), total, pageSize = 10, onchange }: Props = $props();

	const totalPages = $derived(Math.max(1, Math.ceil(total / pageSize)));
	const currentPage = $derived(Math.min(Math.max(1, page), totalPages));
	const start = $derived(total === 0 ? 0 : (currentPage - 1) * pageSize + 1);
	const end = $derived(Math.min(currentPage * pageSize, total));

	function goTo(next: number) {
		const clamped = Math.min(Math.max(1, next), totalPages);
		if (clamped === currentPage) return;
		page = clamped;
		onchange?.(clamped);
	}
</script>

{#if total > pageSize}
	<nav
		aria-label="Pagination"
		class="flex items-center justify-between border-t border-zinc-200 bg-zinc-50/60 px-4 py-2.5 text-xs text-zinc-500"
	>
		<span class="font-mono text-[11px] tabular-nums">
			{start}–{end} dari {total}
		</span>
		<div class="flex items-center gap-1.5">
			<button
				type="button"
				disabled={currentPage <= 1}
				onclick={() => goTo(currentPage - 1)}
				aria-label="Halaman sebelumnya"
				class="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-40"
			>
				<ChevronLeft class="h-3.5 w-3.5" strokeWidth={1.5} />
			</button>
			<span class="min-w-[2.5rem] text-center font-mono text-[11px] text-zinc-700 tabular-nums">
				{currentPage}/{totalPages}
			</span>
			<button
				type="button"
				disabled={currentPage >= totalPages}
				onclick={() => goTo(currentPage + 1)}
				aria-label="Halaman berikutnya"
				class="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-40"
			>
				<ChevronRight class="h-3.5 w-3.5" strokeWidth={1.5} />
			</button>
		</div>
	</nav>
{/if}
