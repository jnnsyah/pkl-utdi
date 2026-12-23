<script lang="ts">
	import { page } from '$app/state';
	import Card from '../lib/components/ui/Card.svelte';
</script>

<div class="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
	<Card class="w-full max-w-sm text-left">
		<p class="font-mono text-xs font-medium text-zinc-500 tabular-nums">
			Error {page.status}
		</p>
		<h1 class="mt-1 text-lg font-semibold tracking-tight text-zinc-900">
			{page.status === 404 ? 'Halaman tidak ditemukan' : 'Terjadi kesalahan'}
		</h1>
		<p class="mt-1.5 text-sm text-zinc-600">
			{page.error?.message || 'Permintaan tidak dapat diproses saat ini.'}
		</p>
		<div class="mt-5">
			<a
				href="/"
				class="inline-flex h-8 items-center justify-center rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-900 transition-colors hover:border-zinc-300 hover:bg-zinc-50"
			>
				Kembali ke Beranda
			</a>
		</div>
	</Card>
</div>
