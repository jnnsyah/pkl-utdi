<script lang="ts">
	interface Props {
		tone?: 'success' | 'warning' | 'danger' | 'neutral';
		label: string;
		class?: string;
	}

	let { tone = 'neutral', label, class: className = '' }: Props = $props();

	const tones = {
		success: { dot: 'bg-emerald-400', text: 'text-emerald-700' },
		warning: { dot: 'bg-amber-400', text: 'text-amber-700' },
		danger: { dot: 'bg-rose-400', text: 'text-rose-700' },
		neutral: { dot: 'bg-zinc-300', text: 'text-zinc-600' }
	};
</script>

<span class="inline-flex items-center gap-1.5 text-xs font-medium {tones[tone].text} {className}">
	<span class="h-1.5 w-1.5 rounded-full {tones[tone].dot}" aria-hidden="true"></span>
	{label}
</span>
