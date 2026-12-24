<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { KeyRound, Pencil, Plus, Search, Trash2, UserX } from 'lucide-svelte';
	import {
		Badge,
		Button,
		Drawer,
		EmptyState,
		Input,
		Modal,
		Pagination,
		Select,
		StatusDot,
		toast
	} from '$lib/components/ui/index.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type UserRow = PageData['users'][number];
	type RoleFilter = 'ALL' | 'MENTOR' | 'ADMIN' | 'SISWA';
	type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

	const PAGE_SIZE = 10;

	let searchQuery = $state('');
	let roleFilter = $state<RoleFilter>('ALL');
	let statusFilter = $state<StatusFilter>('ALL');
	let currentPage = $state(1);

	let drawerOpen = $state(false);
	let resetOpen = $state(false);
	let deactivateOpen = $state(false);
	let deleteOpen = $state(false);
	let submitting = $state(false);
	let editing = $state<UserRow | null>(null);
	let resetting = $state<UserRow | null>(null);
	let deactivating = $state<UserRow | null>(null);
	let deleting = $state<UserRow | null>(null);

	let formNama = $state('');
	let formEmail = $state('');
	let formRole = $state<'ADMIN' | 'MENTOR' | 'SISWA'>('MENTOR');
	let formNim = $state('');
	let formPassword = $state('');
	let formActive = $state(true);
	let formMustChange = $state(true);
	let resetPasswordValue = $state('');

	$effect(() => {
		const q = page.url.searchParams.get('q');
		if (q) {
			searchQuery = q;
		}
	});

	const counts = $derived({
		ALL: data.users.length,
		MENTOR: data.users.filter((u) => u.role === 'MENTOR').length,
		ADMIN: data.users.filter((u) => u.role === 'ADMIN').length,
		SISWA: data.users.filter((u) => u.role === 'SISWA').length
	});

	const filteredUsers = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		return data.users.filter((u) => {
			if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
			if (statusFilter === 'ACTIVE' && !u.isActive) return false;
			if (statusFilter === 'INACTIVE' && u.isActive) return false;
			if (!q) return true;
			return (
				u.nama.toLowerCase().includes(q) ||
				u.email.toLowerCase().includes(q) ||
				(u.nim?.toLowerCase().includes(q) ?? false)
			);
		});
	});

	const pagedUsers = $derived(
		filteredUsers.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
	);

	function setFilter(next: RoleFilter) {
		roleFilter = next;
		currentPage = 1;
	}

	function openCreate() {
		editing = null;
		formNama = '';
		formEmail = '';
		formRole = 'MENTOR';
		formNim = '';
		formPassword = '';
		formActive = true;
		formMustChange = true;
		drawerOpen = true;
	}

	function openEdit(row: UserRow) {
		editing = row;
		formNama = row.nama;
		formEmail = row.email;
		formRole = row.role;
		formNim = row.nim ?? '';
		formPassword = '';
		formActive = row.isActive;
		formMustChange = row.mustChangePassword;
		drawerOpen = true;
	}

	function openReset(row: UserRow) {
		resetting = row;
		resetPasswordValue = '';
		resetOpen = true;
	}

	function openDeactivate(row: UserRow) {
		deactivating = row;
		deactivateOpen = true;
	}

	function openDelete(row: UserRow) {
		deleting = row;
		deleteOpen = true;
	}

	const isEditingSelf = $derived(editing?.id === data.currentUserId);
	const isEditingSiswa = $derived(editing?.role === 'SISWA');

	let lastForm: ActionData = null;
	$effect(() => {
		if (!form || form === lastForm) return;
		lastForm = form;
		if (form.success && form.message) {
			toast.show(form.message, 'success');
			drawerOpen = false;
			resetOpen = false;
			deactivateOpen = false;
			deleteOpen = false;
		} else if (form.error) {
			toast.show(form.error, 'error');
		}
	});

	const filterTabs: { value: RoleFilter; label: string }[] = [
		{ value: 'ALL', label: 'Semua' },
		{ value: 'MENTOR', label: 'Mentor' },
		{ value: 'ADMIN', label: 'Admin' },
		{ value: 'SISWA', label: 'Siswa' }
	];

	const statusFilterOptions: { value: StatusFilter; label: string }[] = [
		{ value: 'ALL', label: 'Semua Status' },
		{ value: 'ACTIVE', label: 'Aktif' },
		{ value: 'INACTIVE', label: 'Nonaktif' }
	];
</script>

<svelte:head>
	<title>Mentor & User — PKL-Hub</title>
</svelte:head>

<div class="space-y-5">
	<div data-page-header class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold tracking-tight text-zinc-900">Mentor & User</h1>
			<p class="mt-0.5 text-xs text-zinc-500">
				Kelola akun mentor, admin, status aktif, dan reset password akses.
			</p>
		</div>
		<Button type="button" variant="primary" size="sm" onclick={openCreate}>
			<Plus class="h-3.5 w-3.5" strokeWidth={1.75} />
			User
		</Button>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white p-0.5">
			{#each filterTabs as tab (tab.value)}
				<button
					type="button"
					onclick={() => setFilter(tab.value)}
					class="rounded px-2.5 py-1 text-xs font-medium transition-colors {roleFilter === tab.value
						? 'bg-zinc-900 text-white'
						: 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'}"
				>
					{tab.label}
					<span
						class="ml-1 font-mono text-[10px] tabular-nums {roleFilter === tab.value
							? 'text-zinc-300'
							: 'text-zinc-400'}"
					>
						{counts[tab.value]}
					</span>
				</button>
			{/each}
		</div>

		<div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
			<Select
				size="sm"
				ariaLabel="Filter status"
				options={statusFilterOptions}
				value={statusFilter}
				placeholder="Semua Status"
				onchange={(val) => {
					statusFilter = val as StatusFilter;
					currentPage = 1;
				}}
				class="w-36"
			/>

			<div class="relative w-full sm:w-64">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
					strokeWidth={1.5}
				/>
				<input
					type="text"
					bind:value={searchQuery}
					oninput={() => (currentPage = 1)}
					placeholder="Cari nama, email, NIM..."
					class="h-8 w-full rounded-md border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none"
				/>
			</div>
		</div>
	</div>

	{#if filteredUsers.length === 0}
		<EmptyState
			message={searchQuery.trim()
				? `Tidak ada user yang cocok dengan "${searchQuery.trim()}".`
				: 'Belum ada data user pada filter ini.'}
		>
			{#snippet action()}
				{#if !searchQuery.trim() && roleFilter !== 'SISWA' && statusFilter === 'ALL'}
					<Button type="button" variant="outline" size="sm" onclick={openCreate}>
						<Plus class="h-3.5 w-3.5" strokeWidth={1.75} />
						User
					</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<section class="overflow-hidden rounded-lg border border-zinc-200 bg-white">
			<div class="overflow-x-auto">
				<table class="w-full text-left text-xs">
					<thead class="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500">
						<tr>
							<th class="px-4 py-2.5 font-medium">Nama & Email</th>
							<th class="px-4 py-2.5 font-medium">NIM</th>
							<th class="px-4 py-2.5 font-medium">Role</th>
							<th class="px-4 py-2.5 font-medium">Status</th>
							<th class="px-4 py-2.5 text-right font-medium">Aksi</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-zinc-100">
						{#each pagedUsers as row (row.id)}
							<tr class="h-12 transition-colors hover:bg-zinc-50/70">
								<td class="px-4 py-2">
									<div class="flex items-center gap-1.5">
										<span class="font-medium text-zinc-900">{row.nama}</span>
										{#if row.id === data.currentUserId}
											<span class="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
												Anda
											</span>
										{/if}
									</div>
									<p class="text-[11px] text-zinc-500">{row.email}</p>
								</td>
								<td class="px-4 py-2 font-mono text-zinc-700 tabular-nums">
									{row.nim ?? '—'}
								</td>
								<td class="px-4 py-2">
									<Badge>{row.role}</Badge>
								</td>
								<td class="px-4 py-2">
									<div class="flex flex-col gap-0.5">
										<StatusDot
											tone={row.isActive ? 'success' : 'neutral'}
											label={row.isActive ? 'Aktif' : 'Nonaktif'}
										/>
										{#if row.isActive && row.mustChangePassword}
											<span class="text-[10px] text-amber-600">Wajib ganti password</span>
										{:else if row.isActive && !row.hasPassword}
											<span class="text-[10px] text-zinc-400">Tanpa password</span>
										{/if}
									</div>
								</td>
								<td class="px-4 py-2 text-right">
									<div class="inline-flex items-center gap-0.5">
										<button
											type="button"
											onclick={() => openEdit(row)}
											title="Edit user"
											aria-label="Edit user {row.nama}"
											class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
										>
											<Pencil class="h-3.5 w-3.5" strokeWidth={1.5} />
										</button>
										<button
											type="button"
											onclick={() => openReset(row)}
											title="Reset password"
											aria-label="Reset password {row.nama}"
											class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-amber-50 hover:text-amber-700"
										>
											<KeyRound class="h-3.5 w-3.5" strokeWidth={1.5} />
										</button>
										{#if row.isActive && row.id !== data.currentUserId}
											<button
												type="button"
												onclick={() => openDeactivate(row)}
												title="Nonaktifkan"
												aria-label="Nonaktifkan {row.nama}"
												class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-700"
											>
												<UserX class="h-3.5 w-3.5" strokeWidth={1.5} />
											</button>
										{/if}
										{#if row.id !== data.currentUserId}
											<button
												type="button"
												onclick={() => openDelete(row)}
												title="Hapus user"
												aria-label="Hapus {row.nama}"
												class="rounded p-1.5 text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-700"
											>
												<Trash2 class="h-3.5 w-3.5" strokeWidth={1.5} />
											</button>
										{/if}
										</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<Pagination bind:page={currentPage} total={filteredUsers.length} pageSize={PAGE_SIZE} />
		</section>
	{/if}
</div>

<Drawer
	bind:open={drawerOpen}
	title={editing ? `Edit User · ${editing.nama}` : 'Tambah Mentor / Admin'}
	subtitle={editing
		? 'Perubahan status nonaktif langsung mencabut sesi login user.'
		: 'Akun siswa dibuat melalui menu Siswa atau Batch.'}
	onClose={() => (drawerOpen = false)}
>
	<form
		method="POST"
		action={editing ? '?/update' : '?/create'}
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				submitting = false;
				await update();
			};
		}}
		class="space-y-4"
	>
		{#if editing}
			<input type="hidden" name="id" value={editing.id} />
			<input type="hidden" name="isActive" value={formActive ? 'true' : 'false'} />
			{#if isEditingSelf || isEditingSiswa}
				<input type="hidden" name="role" value={formRole} />
			{/if}
		{:else}
			<input type="hidden" name="mustChangePassword" value={formMustChange ? 'true' : 'false'} />
		{/if}

		<Input label="Nama Lengkap" name="nama" placeholder="Nama lengkap" required bind:value={formNama} />
		<Input
			label="Email"
			name="email"
			type="email"
			placeholder="nama@domain.com"
			required
			bind:value={formEmail}
		/>

		{#if editing && (isEditingSelf || isEditingSiswa)}
			<div class="space-y-1">
				<span class="block text-xs font-medium text-zinc-700">Role</span>
				<p class="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-600">
					{formRole}
					<span class="ml-1 font-normal text-zinc-400">
						({isEditingSelf ? 'role sendiri terkunci' : 'kelola profil di menu Siswa'})
					</span>
				</p>
			</div>
		{:else}
			<Select
				label="Role"
				name="role"
				bind:value={formRole}
				options={[
					{ value: 'MENTOR', label: 'MENTOR' },
					{ value: 'ADMIN', label: 'ADMIN' }
				]}
			/>
		{/if}

		{#if formRole === 'MENTOR'}
			<Input
				label="NIM (Opsional)"
				name="nim"
				placeholder="Contoh: 225410001"
				class="font-mono"
				bind:value={formNim}
			/>
		{/if}

		{#if !editing}
			<Input
				label="Password Sementara"
				name="password"
				type="password"
				placeholder="Minimal 8 karakter"
				required
				minlength={8}
				bind:value={formPassword}
			/>
			<label class="flex items-center gap-2 text-xs text-zinc-700">
				<input
					type="checkbox"
					bind:checked={formMustChange}
					class="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900"
				/>
				Wajib ganti password saat login pertama
			</label>
		{:else}
			<label class="flex items-center gap-2 text-xs text-zinc-700 {isEditingSelf ? 'opacity-60' : ''}">
				<input
					type="checkbox"
					bind:checked={formActive}
					disabled={isEditingSelf}
					class="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900"
				/>
				Akun aktif (bisa login)
			</label>
		{/if}

		<div class="flex items-center justify-end gap-2 border-t border-zinc-200 pt-4">
			<Button type="button" variant="outline" size="sm" onclick={() => (drawerOpen = false)}>
				Batal
			</Button>
			<Button type="submit" variant="primary" size="sm" loading={submitting}>
				Simpan
			</Button>
		</div>
	</form>
</Drawer>

<Modal
	bind:open={resetOpen}
	title="Reset Password"
	description={resetting
		? `Atur password sementara untuk ${resetting.nama} (${resetting.email}). Sesi aktif user akan dicabut dan user wajib ganti password saat login berikutnya.`
		: ''}
	onClose={() => (resetOpen = false)}
>
	{#if resetting}
		<form
			id="reset-password-form"
			method="POST"
			action="?/resetPassword"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
			class="space-y-3"
		>
			<input type="hidden" name="id" value={resetting.id} />
			<Input
				label="Password Sementara Baru"
				name="password"
				type="password"
				placeholder="Minimal 8 karakter"
				required
				minlength={8}
				bind:value={resetPasswordValue}
			/>
		</form>
	{/if}

	{#snippet footer()}
		<Button type="button" variant="outline" size="sm" onclick={() => (resetOpen = false)}>
			Batal
		</Button>
		<Button
			type="submit"
			form="reset-password-form"
			variant="primary"
			size="sm"
			loading={submitting}
		>
			Reset Password
		</Button>
	{/snippet}
</Modal>

<Modal
	bind:open={deactivateOpen}
	title="Nonaktifkan User"
	description={deactivating
		? `${deactivating.nama} (${deactivating.email}) tidak akan bisa login. Sesi aktif akan dicabut.`
		: ''}
	onClose={() => (deactivateOpen = false)}
>
	{#if deactivating}
		<form
			id="deactivate-form"
			method="POST"
			action="?/update"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
		>
			<input type="hidden" name="id" value={deactivating.id} />
			<input type="hidden" name="nama" value={deactivating.nama} />
			<input type="hidden" name="email" value={deactivating.email} />
			<input type="hidden" name="role" value={deactivating.role} />
			<input type="hidden" name="nim" value={deactivating.nim ?? ''} />
			<input type="hidden" name="isActive" value="false" />
		</form>
	{/if}

	{#snippet footer()}
		<Button type="button" variant="outline" size="sm" onclick={() => (deactivateOpen = false)}>
			Batal
		</Button>
		<Button
			type="submit"
			form="deactivate-form"
			variant="destructive"
			size="sm"
			loading={submitting}
		>
			Nonaktifkan
		</Button>
	{/snippet}
</Modal>

<Modal
	bind:open={deleteOpen}
	title="Hapus User"
	description={deleting
		? `Yakin hapus permanen ${deleting.nama} (${deleting.email})? Profil, sesi, dan data penempatan terkait ikut terhapus.`
		: ''}
	onClose={() => (deleteOpen = false)}
>
	{#if deleting}
		<form
			id="delete-user-form"
			method="POST"
			action="?/delete"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
		>
			<input type="hidden" name="id" value={deleting.id} />
		</form>
	{/if}

	{#snippet footer()}
		<Button type="button" variant="outline" size="sm" onclick={() => (deleteOpen = false)}>
			Batal
		</Button>
		<Button
			type="submit"
			form="delete-user-form"
			variant="destructive"
			size="sm"
			loading={submitting}
		>
			Hapus Permanen
		</Button>
	{/snippet}
</Modal>
