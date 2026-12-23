<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from 'lucide-svelte';
	import { fade, scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		onClose: () => void;
		children?: Snippet;
		footer?: Snippet;
	}

	let { open = $bindable(false), title, description, onClose, children, footer }: Props = $props();

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div
		transition:fade={{ duration: 150 }}
		class="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/25 p-4"
		role="dialog"
		aria-modal="true"
		aria-labelledby="modal-title"
	>
		<button
			type="button"
			class="fixed inset-0 cursor-default"
			aria-label="Tutup modal"
			onclick={onClose}
		></button>
		<div
			transition:scale={{ start: 0.96, duration: 150, easing: cubicOut }}
			class="relative z-10 w-full max-w-md rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
		>
			<div class="flex items-start justify-between gap-4">
				<div>
					<h2 id="modal-title" class="text-base font-semibold tracking-tight text-zinc-900">
						{title}
					</h2>
					{#if description}
						<p class="mt-1 text-sm text-zinc-600">{description}</p>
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

			{#if children}
				<div class="mt-4">
					{@render children()}
				</div>
			{/if}

			{#if footer}
				<div class="mt-5 flex items-center justify-end gap-2">
					{@render footer()}
				</div>
			{/if}
		</div>
	</div>
{/if}
