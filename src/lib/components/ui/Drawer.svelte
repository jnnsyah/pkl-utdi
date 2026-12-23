<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from 'lucide-svelte';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

	interface Props {
		open: boolean;
		title: string;
		subtitle?: string;
		onClose: () => void;
		children: Snippet;
	}

	let { open = $bindable(false), title, subtitle, onClose, children }: Props = $props();

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div
		transition:fade={{ duration: 180 }}
		class="fixed inset-0 z-50 flex justify-end bg-zinc-950/25 backdrop-blur-[1px]"
		role="dialog"
		aria-modal="true"
		aria-labelledby="drawer-title"
	>
		<button
			type="button"
			class="fixed inset-0 cursor-default"
			aria-label="Tutup panel"
			onclick={onClose}
		></button>
		<div
			transition:fly={{ x: 448, duration: 220, easing: cubicOut }}
			class="relative z-10 flex h-full w-full max-w-md flex-col border-l border-zinc-200 bg-white shadow-sm"
		>
			<div class="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4">
				<div>
					<h2 id="drawer-title" class="text-base font-semibold tracking-tight text-zinc-900">
						{title}
					</h2>
					{#if subtitle}
						<p class="mt-0.5 text-xs text-zinc-500">{subtitle}</p>
					{/if}
				</div>
				<button
					type="button"
					onclick={onClose}
					class="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
					aria-label="Tutup"
				>
					<X class="h-4 w-4" strokeWidth={1.5} />
				</button>
			</div>
			<div class="flex-1 overflow-y-auto p-5">
				{@render children()}
			</div>
		</div>
	</div>
{/if}
