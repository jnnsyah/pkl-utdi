<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends HTMLButtonAttributes {
		variant?: 'primary' | 'outline' | 'ghost' | 'destructive';
		size?: 'sm' | 'md';
		loading?: boolean;
		children: Snippet;
	}

	let {
		variant = 'primary',
		size = 'md',
		loading = false,
		disabled = false,
		class: className = '',
		children,
		...rest
	}: Props = $props();

	const base =
		'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 cursor-pointer';

	const variants = {
		primary: 'bg-zinc-800 text-white hover:bg-zinc-700',
		outline: 'border border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50 hover:border-zinc-300',
		ghost: 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900',
		destructive: 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
	};

	const sizes = {
		sm: 'h-8 px-3 text-xs',
		md: 'h-9 px-3.5 text-sm'
	};
</script>

<button
	class="{base} {variants[variant]} {sizes[size]} {className}"
	disabled={disabled || loading}
	{...rest}
>
	{#if loading}
		<span
			class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
			aria-hidden="true"
		></span>
	{/if}
	{@render children()}
</button>
