<script lang="ts">
	import { Badge, Card } from '$lib/components/ui/index.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="min-h-screen bg-zinc-50 px-6 py-8">
	<div class="mx-auto max-w-4xl space-y-6">
		<div class="flex items-center justify-between border-b border-zinc-200 pb-4">
			<div>
				<h1 class="text-xl font-semibold tracking-tight text-zinc-900">PKL-Hub</h1>
				<p class="mt-0.5 text-xs text-zinc-500">Universitas Teknologi Digital Indonesia</p>
			</div>
			<div class="flex items-center gap-3">
				<span class="text-sm text-zinc-700">{data.user.nama}</span>
				<Badge>{data.user.role}</Badge>
				<form method="POST" action="/logout">
					<button
						type="submit"
						class="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50"
					>
						Keluar
					</button>
				</form>
			</div>
		</div>

		<Card>
			<h2 class="text-sm font-semibold text-zinc-900">Ringkasan</h2>
			<p class="mt-1 text-sm text-zinc-600">
				Anda berhasil masuk sebagai <span class="font-medium text-zinc-900">{data.user.email}</span>.
				Modul dashboard dan master data siap dibangun di sini.
			</p>
		</Card>
	</div>
</div>
