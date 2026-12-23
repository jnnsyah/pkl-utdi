<script lang="ts">
	import { X } from 'lucide-svelte';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { toast } from './toast.svelte.js';

	const dotColors = {
		neutral: 'bg-zinc-400',
		success: 'bg-emerald-400',
		error: 'bg-rose-400'
	};
</script>

{#if toast.items.length > 0}
	<div class="fixed right-4 bottom-4 z-50 flex w-full max-w-xs flex-col gap-2">
		{#each toast.items as item (item.id)}
			<div
				in:fly={{ y: 12, duration: 180, easing: cubicOut }}
				out:fade={{ duration: 120 }}
				class="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 shadow-sm"
				role="status"
			>
				<div class="flex items-center gap-2.5">
					<span class="h-1.5 w-1.5 shrink-0 rounded-full {dotColors[item.tone]}"></span>
					<span>{item.message}</span>
				</div>
				<button
					type="button"
					onclick={() => toast.dismiss(item.id)}
					class="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
					aria-label="Tutup notifikasi"
				>
					<X class="h-3.5 w-3.5" strokeWidth={1.5} />
				</button>
			</div>
		{/each}
	</div>
{/if}
