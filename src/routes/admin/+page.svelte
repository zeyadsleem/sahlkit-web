<script lang="ts">
	import { untrack } from 'svelte';
	import { get } from 'svelte/store';
	import { createQuery, createMutation, useQueryClient } from '@tanstack/svelte-query';
	import {
		createTable, FlexRender, renderSnippet, tableFeatures,
		columnFilteringFeature, globalFilteringFeature, rowSortingFeature, rowPaginationFeature,
		rowSelectionFeature,
		createFilteredRowModel, createSortedRowModel, createPaginatedRowModel,
		filterFns, sortFns, type ColumnDef
	} from '@tanstack/svelte-table';
	import { createForm } from '@tanstack/svelte-form';
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { z } from 'zod';
	import { format } from 'date-fns';
	import { toast } from 'svelte-sonner';
	import { Plus, Search, LogOut, Wallet, Download, UserPlus, LoaderCircle, RefreshCw } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { rpc } from '#lib/rpc-client.ts';
	import { authClient } from '#lib/auth-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Input, InputGroup } from '#lib/components/ui/input/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import { Select } from '#lib/components/ui/select/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import {
		AlertDialog,
		AlertDialogBackdrop,
		AlertDialogClose,
		AlertDialogContent,
		AlertDialogDescription,
		AlertDialogTitle,
		AlertDialogTrigger
	} from '#lib/components/ui/alert-dialog/index.ts';
	import { ActivityChart } from '#lib/features/admin/index.ts';
	import { States } from '#lib/features/states/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type ItemRow = (typeof data.items)[number];
	const queryClient = useQueryClient();
	const canManage = data.tenant.role === 'owner' || data.tenant.role === 'admin';
	const isOwner = data.tenant.role === 'owner';

	const itemsQuery = createQuery(() => ({
		queryKey: ['items'],
		initialData: data.items,
		queryFn: async (): Promise<ItemRow[]> => (await rpc.items.list()).items
	}));
	const rows = $derived(itemsQuery.data ?? data.items);
	const membersQuery = createQuery(() => ({
		queryKey: ['members'],
		enabled: canManage,
		queryFn: async () => (await rpc.members.list()).members
	}));
	const invitationsQuery = createQuery(() => ({
		queryKey: ['invitations'],
		enabled: canManage,
		queryFn: async () => (await rpc.members.invitations()).invitations
	}));
	const overviewQuery = createQuery(() => ({
		queryKey: ['admin-overview'],
		enabled: canManage,
		queryFn: () => rpc.admin.overview()
	}));
	const billingQuery = createQuery(() => ({
		queryKey: ['billing'],
		enabled: canManage,
		queryFn: () => rpc.billing.status()
	}));

	const invalidateAll = () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: ['items'] }),
			queryClient.invalidateQueries({ queryKey: ['members'] }),
			queryClient.invalidateQueries({ queryKey: ['invitations'] }),
			queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
			queryClient.invalidateQueries({ queryKey: ['notifications'] })
		]);

	/* TanStack Virtual for the audit timeline (long read-only list). */
	let auditScrollEl = $state<HTMLDivElement | null>(null);
	const auditVirtualizer = createVirtualizer({
		count: 0,
		getScrollElement: () => auditScrollEl,
		estimateSize: () => 52,
		overscan: 5,
		initialRect: { width: 320, height: 260 }
	});
	$effect(() => {
		const count = overviewQuery.data?.audit.length ?? 0;
		untrack(() => get(auditVirtualizer).setOptions({ count }));
	});

	/* TanStack Table v9: sort + global filter + status filter + selection + pagination. */
	const features = tableFeatures({
		columnFilteringFeature, globalFilteringFeature, rowSortingFeature, rowPaginationFeature,
		rowSelectionFeature,
		filteredRowModel: createFilteredRowModel(),
		sortedRowModel: createSortedRowModel(),
		paginatedRowModel: createPaginatedRowModel(),
		filterFns, sortFns
	});
	const statusLabel = (status: string) =>
		status === 'active' ? m.active() : status === 'archived' ? m.archived() : m.draft();
	const roleLabel = (role: string) =>
		role === 'owner' ? m.owner() : role === 'admin' ? m.admin_role() : role === 'viewer' ? m.viewer_role() : m.member_role();
	const columns: ColumnDef<typeof features, ItemRow>[] = [
		{ id: 'select', header: () => '', enableSorting: false, cell: ({ row }) => renderSnippet(selectCell, { item: row.original }) },
		{ accessorKey: 'title', header: () => m.item_title() },
		{ accessorKey: 'status', header: () => m.status(), cell: ({ row }) => renderSnippet(statusCell, { item: row.original }) },
		{ accessorKey: 'createdAt', header: () => m.created(), cell: ({ row }) => format(new Date(row.original.createdAt), 'yyyy-MM-dd') },
		{ id: 'actions', header: () => m.actions(), enableSorting: false, cell: ({ row }) => renderSnippet(actionsCell, { item: row.original }) }
	];
	const table = createTable({
		features, columns,
		get data() { return rows; },
		getRowId: (row) => row.id,
		initialState: { pagination: { pageIndex: 0, pageSize: 10 }, sorting: [{ id: 'createdAt', desc: true }] }
	});
	let search = $state('');
	let statusFilter = $state('');
	function onSearch(event: Event & { currentTarget: HTMLInputElement }) {
		search = event.currentTarget.value;
		table.setGlobalFilter(search || undefined);
	}
	function onStatusFilter(next: string) {
		statusFilter = next;
		table.getColumn('status')?.setFilterValue(statusFilter || undefined);
	}
	const selectedIds = $derived(Object.keys(table.atoms.rowSelection.get()).filter((id) => table.atoms.rowSelection.get()[id]));
	const visibleRows = $derived(table.getRowModel().rows.map((r) => r.original));

	const transition = createMutation(() => ({
		mutationFn: (input: { id: string; to: 'active' | 'archived'; expectedVersion: number }) =>
			rpc.items.transition(input),
		onSuccess: async () => { toast.success(m.saved()); await invalidateAll(); },
		onError: () => toast.error(m.error_generic())
	}));
	const bulk = createMutation(() => ({
		mutationFn: (to: 'active' | 'archived') => rpc.itemsBulk({ ids: selectedIds, to }),
		onSuccess: async (result) => {
			toast.success(`${m.saved()} · ${result.changed}`);
			table.resetRowSelection();
			await invalidateAll();
		},
		onError: () => toast.error(m.error_generic())
	}));

	let createKey = $state(crypto.randomUUID());
	const itemForm = createForm(() => ({
		defaultValues: { title: '' },
		validators: {
			onSubmit: z.object({ title: z.string().trim().min(1).max(200) }),
			onBlur: z.object({ title: z.string().trim().min(1).max(200) })
		},
		onSubmit: async ({ value }) => {
			try {
				await rpc.items.create({ title: value.title, idempotencyKey: createKey });
				createKey = crypto.randomUUID();
				itemForm.reset();
				toast.success(m.saved());
				await invalidateAll();
			} catch {
				toast.error(m.error_generic());
			}
		}
	}));

	/* Members management */
	let inviteEmail = $state('');
	let inviteRole = $state<'admin' | 'member' | 'viewer'>('member');
	let inviteError = $state('');
	let lastInvitePath = $state('');
	const invite = createMutation(() => ({
		mutationFn: () => rpc.members.invite({ email: inviteEmail.trim(), role: inviteRole }),
		onSuccess: async (result) => {
			lastInvitePath = result.invitePath;
			inviteEmail = '';
			inviteError = '';
			toast.success(m.invite_sent());
			await invalidateAll();
		},
		onError: (err) => { inviteError = err instanceof Error ? err.message : m.error_generic(); }
	}));
	function submitInvite(event: SubmitEvent) {
		event.preventDefault();
		if (!z.email().safeParse(inviteEmail.trim()).success) {
			inviteError = m.invalid_email();
			return;
		}
		invite.mutate();
	}
	const changeRole = createMutation(() => ({
		mutationFn: (input: { userId: string; role: 'admin' | 'member' | 'viewer' }) =>
			rpc.members.changeRole(input),
		onSuccess: async () => { toast.success(m.saved()); await invalidateAll(); },
		onError: (err) => toast.error(err instanceof Error ? err.message : m.error_generic())
	}));
	const removeMember = createMutation(() => ({
		mutationFn: (userId: string) => rpc.members.remove({ userId }),
		onSuccess: async () => { toast.success(m.saved()); await invalidateAll(); },
		onError: (err) => toast.error(err instanceof Error ? err.message : m.error_generic())
	}));
	const revokeInvite = createMutation(() => ({
		mutationFn: (id: string) => rpc.members.revokeInvitation({ id }),
		onSuccess: async () => { toast.success(m.saved()); await invalidateAll(); },
		onError: () => toast.error(m.error_generic())
	}));

	async function exportCsv() {
		try {
			const { filename, csv } = await rpc.admin.exportItems();
			const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
			const a = document.createElement('a');
			a.href = url;
			a.download = filename;
			a.click();
			URL.revokeObjectURL(url);
		} catch {
			toast.error(m.error_generic());
		}
	}
	const drain = createMutation(() => ({
		mutationFn: () => rpc.admin.drainOutbox(),
		onSuccess: async (r) => {
			toast.info(`${m.drain_outbox()}: ${r.claimed} · ${r.sent} · ${r.skippedLog} · ${r.dead}`);
			await invalidateAll();
		},
		onError: () => toast.error(m.error_generic())
	}));

	async function checkout() {
		try {
			const r = await rpc.billing.checkout({ amountEgp: 4000 });
			// Only a real hosted result carries a checkoutUrl (contract-enforced).
			if (r.status === 'hosted') location.assign(r.checkoutUrl);
			else toast.info(r.instructions);
		} catch {
			toast.error(m.error_generic());
		}
	}
	async function logout() {
		await authClient.signOut();
		await goto('/', { invalidateAll: true });
	}
	async function copyInvite() {
		await navigator.clipboard.writeText(`${location.origin}${lastInvitePath}`);
		toast.success(m.saved());
	}
</script>

{#snippet statusCell({ item }: { item: ItemRow })}
	<Badge variant={item.status === 'active' ? 'success' : item.status === 'archived' ? 'outline' : 'secondary'}>{statusLabel(item.status)}</Badge>
{/snippet}
{#snippet selectCell({ item }: { item: ItemRow })}
	<Checkbox
		aria-label={item.title}
		checked={Boolean(table.atoms.rowSelection.get()[item.id])}
		onchange={(next) =>
			table.setRowSelection((old) => {
				const updated = { ...old };
				if (next === true) updated[item.id] = true;
				else delete updated[item.id];
				return updated;
			})}
	/>
{/snippet}
{#snippet actionsCell({ item }: { item: ItemRow })}
	<div class="flex flex-wrap gap-1.5">
		{#if item.status === 'draft'}
			<Button size="sm" variant="secondary" disabled={transition.isPending} onclick={() => transition.mutate({ id: item.id, to: 'active', expectedVersion: item.version })}>{m.activate()}</Button>
		{/if}
		{#if item.status !== 'archived'}
			<Button size="sm" variant="ghost" disabled={transition.isPending} onclick={() => transition.mutate({ id: item.id, to: 'archived', expectedVersion: item.version })}>{m.archive()}</Button>
		{/if}
	</div>
{/snippet}

<div class="admin-shell space-y-4 sm:space-y-5">
	<header class="flex flex-wrap items-center justify-between gap-3">
		<div class="min-w-0">
			<h1 class="type-page-title">{m.admin_title()}</h1>
			<p class="type-body-sm truncate text-muted-foreground">{data.tenant.organizationName} · {roleLabel(data.tenant.role)}</p>
		</div>
		<Button variant="ghost" size="sm" onclick={logout}><LogOut /> {m.logout()}</Button>
	</header>
	<p class="type-meta text-muted-foreground">{m.demo_note()}</p>

	{#if canManage}
		{#if overviewQuery.isPending}
			<div class="grid grid-cols-2 gap-3 lg:grid-cols-4" role="status" aria-label={m.loading()}>
				{#each [0, 1, 2, 3] as i (i)}<Card class="p-4"><States kind="loading" /></Card>{/each}
			</div>
		{:else if overviewQuery.isError}
			<Card class="p-4"><States kind="error" onretry={() => overviewQuery.refetch()} /></Card>
		{:else if overviewQuery.data}
			{@const k = overviewQuery.data.kpis}
			<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
				{#each [
					{ label: m.kpi_items(), value: k.itemsTotal },
					{ label: m.kpi_active(), value: k.itemsActive },
					{ label: m.kpi_members(), value: k.members },
					{ label: m.kpi_pending_invites(), value: k.pendingInvites }
				] as kpi (kpi.label)}
					<Card class="p-4 sm:p-5">
						<p class="type-meta font-semibold text-muted-foreground">{kpi.label}</p>
						<p class="type-kpi mt-1">{kpi.value}</p>
					</Card>
				{/each}
			</div>
			<div class="grid gap-4 lg:grid-cols-5">
				<Card class="min-w-0 p-4 sm:p-5 lg:col-span-3">
					<h2 class="type-title">{m.activity_14d()}</h2>
					<div class="mt-2"><ActivityChart series={overviewQuery.data.series} /></div>
					<div class="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
						<span>{m.outbox_pending()}: <bdi>{k.outboxPending}</bdi></span>
						<Button variant="outline" size="sm" disabled={drain.isPending} onclick={() => drain.mutate()}>
							<RefreshCw class={drain.isPending ? 'animate-spin motion-reduce:animate-none' : ''} /> {m.drain_outbox()}
						</Button>
					</div>
				</Card>
				<Card class="min-w-0 p-4 sm:p-5 lg:col-span-2">
					<h2 class="type-title">{m.audit_timeline()}</h2>
					{#if overviewQuery.data.audit.length}
						<div bind:this={auditScrollEl} class="mt-3 max-h-64 overflow-y-auto">
							<ul class="relative w-full" style="height: {$auditVirtualizer.getTotalSize()}px">
								{#each $auditVirtualizer.getVirtualItems() as vRow (vRow.index)}
									{@const entry = overviewQuery.data.audit[vRow.index]}
									{#if entry}
										<li data-index={vRow.index} use:$auditVirtualizer.measureElement class="absolute start-0 top-0 w-full border-b py-2" style="transform: translateY({vRow.start}px)">
											<p class="truncate text-sm font-medium"><bdi>{entry.action}</bdi> · {entry.actor}</p>
											<p class="type-meta text-muted-foreground">{new Date(entry.createdAt).toLocaleString()}</p>
										</li>
									{/if}
								{/each}
							</ul>
						</div>
					{:else}
						<States kind="empty" />
					{/if}
				</Card>
			</div>
		{/if}
	{/if}

	<Card class="p-4 sm:p-5">
		<form class="flex flex-wrap items-end gap-3" onsubmit={(e) => { e.preventDefault(); itemForm.handleSubmit(); }}>
			<itemForm.Field name="title">
				{#snippet children(field)}
					<div class="min-w-0 flex-1 basis-56 space-y-1.5">
						<Label for="item-title">{m.item_title()}</Label>
						<Input id="item-title" required value={field.state.value} oninput={(e) => field.handleChange(e.currentTarget.value)} onblur={field.handleBlur} aria-invalid={field.state.meta.errors.length > 0} />
						{#if field.state.meta.isTouched && field.state.meta.errors.length}
							<p class="text-sm font-medium text-destructive" role="alert">{m.field_required()}</p>
						{/if}
					</div>
				{/snippet}
			</itemForm.Field>
			<itemForm.Subscribe>
				{#snippet children(state)}
					<Button type="submit" disabled={state.isSubmitting} aria-busy={state.isSubmitting}>
						{#if state.isSubmitting}<LoaderCircle class="animate-spin motion-reduce:animate-none" /> {m.saving()}{:else}<Plus /> {m.add_item()}{/if}
					</Button>
				{/snippet}
			</itemForm.Subscribe>
		</form>
	</Card>

	<Card class="overflow-hidden">
		<div class="flex flex-wrap items-center gap-2 border-b p-4">
			<InputGroup class="basis-48">
				{#snippet icon()}<Search />{/snippet}
				<Input class="ps-11" placeholder={m.search()} value={search} oninput={onSearch} aria-label={m.search()} />
			</InputGroup>
			<Select
				value={statusFilter}
				onchange={onStatusFilter}
				aria-label={m.status()}
				class="w-auto"
				options={[
					{ value: '', label: m.filter_status() },
					{ value: 'draft', label: m.draft() },
					{ value: 'active', label: m.active() },
					{ value: 'archived', label: m.archived() }
				]}
			/>
			<Badge variant="outline">{m.items()}: {rows.length}</Badge>
			{#if canManage}
				<Button variant="outline" size="sm" onclick={exportCsv}><Download /> {m.export_csv()}</Button>
			{/if}
		</div>
		{#if selectedIds.length}
			<div class="flex flex-wrap items-center gap-2 border-b bg-accent/50 px-4 py-2 text-sm">
				<span class="font-semibold">{selectedIds.length} {m.selected()}</span>
				<Button size="sm" variant="secondary" disabled={bulk.isPending} onclick={() => bulk.mutate('active')}>{m.bulk_activate()}</Button>
				<Button size="sm" variant="ghost" disabled={bulk.isPending} onclick={() => bulk.mutate('archived')}>{m.bulk_archive()}</Button>
			</div>
		{/if}

		{#if itemsQuery.isError}
			<States kind="error" onretry={() => itemsQuery.refetch()} />
		{:else}
			<!-- Mobile: cards, no horizontal table scroll. -->
			<ul class="divide-y md:hidden">
				{#each visibleRows as item (item.id)}
					<li class="space-y-2 p-4">
						<div class="flex items-start gap-2">
							{@render selectCell({ item })}
							<p class="min-w-0 flex-1 font-medium leading-snug">{item.title}</p>
							{@render statusCell({ item })}
						</div>
						<p class="type-meta text-muted-foreground">{format(new Date(item.createdAt), 'yyyy-MM-dd')}</p>
						{@render actionsCell({ item })}
					</li>
				{:else}
					<li><States kind="empty" message={m.no_items()} /></li>
				{/each}
			</ul>
			<!-- Desktop: TanStack Table. -->
			<div class="hidden overflow-x-auto md:block">
				<table class="w-full min-w-[640px] text-start text-sm">
					<thead class="bg-muted/60">
						{#each table.getHeaderGroups() as group (group.id)}
							<tr>
								{#each group.headers as header (header.id)}
									<th class="px-4 py-3 text-start font-bold text-muted-foreground">
										{#if header.column.getCanSort()}
											<Button variant="ghost" size="sm" class="min-h-11 min-w-11 justify-start px-0 text-start" onclick={header.column.getToggleSortingHandler()}>
												<FlexRender {header} /> {header.column.getIsSorted() === 'asc' ? '↑' : header.column.getIsSorted() === 'desc' ? '↓' : ''}
											</Button>
										{:else}<FlexRender {header} />{/if}
									</th>
								{/each}
							</tr>
						{/each}
					</thead>
					<tbody class="divide-y">
						{#each table.getRowModel().rows as row (row.id)}
							<tr>
								{#each row.getAllCells() as cell (cell.id)}
									<td class="px-4 py-3 align-middle"><FlexRender {cell} /></td>
								{/each}
							</tr>
						{:else}
							<tr><td colspan={columns.length}><States kind="empty" message={m.no_items()} /></td></tr>
						{/each}
					</tbody>
				</table>
			</div>
			<div class="flex items-center justify-between border-t p-3 text-sm">
				<Button variant="ghost" size="sm" disabled={!table.getCanPreviousPage()} onclick={() => table.previousPage()}>‹</Button>
				<span>{table.atoms.pagination.get().pageIndex + 1} / {Math.max(1, table.getPageCount())}</span>
				<Button variant="ghost" size="sm" disabled={!table.getCanNextPage()} onclick={() => table.nextPage()}>›</Button>
			</div>
		{/if}
	</Card>

	{#if canManage}
		<div class="grid gap-4 lg:grid-cols-2">
			<Card class="min-w-0 p-4 sm:p-5">
				<h2 class="type-title">{m.members()}</h2>
				{#if membersQuery.isPending}
					<div class="mt-3"><States kind="loading" /></div>
				{:else if membersQuery.isError}
					<States kind="error" onretry={() => membersQuery.refetch()} />
				{:else}
					<ul class="mt-2 divide-y">
						{#each membersQuery.data ?? [] as member (member.userId)}
							<li class="space-y-2 py-3">
								<div class="flex items-center justify-between gap-2">
									<span class="min-w-0">
										<span class="block truncate font-medium">{member.name}</span>
										<span class="type-meta block truncate text-muted-foreground" dir="ltr">{member.email}</span>
									</span>
									<Badge variant="secondary">{roleLabel(member.role)}</Badge>
								</div>
								{#if member.role !== 'owner' && member.userId !== data.tenant.userId && (isOwner || member.role !== 'admin')}
									<div class="flex flex-wrap items-center gap-2">
										<Select
										value={member.role}
										aria-label={m.change_role()}
										class="w-auto"
										onchange={(next) => changeRole.mutate({ userId: member.userId, role: next as 'admin' | 'member' | 'viewer' })}
										options={[
											...(isOwner ? [{ value: 'admin', label: m.admin_role() }] : []),
											{ value: 'member', label: m.member_role() },
											{ value: 'viewer', label: m.viewer_role() }
										]}
									/>
										<AlertDialog
											onOpenChange={(open, details) => {
												if (!open && details.returnValue === 'confirm') removeMember.mutate(member.userId);
											}}
										>
											<AlertDialogTrigger variant="outline" size="sm" disabled={removeMember.isPending}>
												{m.remove()}
											</AlertDialogTrigger>
											<AlertDialogBackdrop />
											<AlertDialogContent>
												<AlertDialogTitle>{m.confirm_remove()}</AlertDialogTitle>
												<AlertDialogDescription>{member.name}</AlertDialogDescription>
												<div class="flex flex-wrap gap-2">
													<AlertDialogClose>{m.cancel()}</AlertDialogClose>
													<AlertDialogClose variant="destructive" value="confirm">{m.remove()}</AlertDialogClose>
												</div>
											</AlertDialogContent>
										</AlertDialog>
									</div>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}

				<form class="mt-4 space-y-3 border-t pt-4" onsubmit={submitInvite}>
					<h3 class="type-title flex items-center gap-2"><UserPlus class="size-5" /> {m.invite_member()}</h3>
					<div class="flex flex-wrap items-end gap-2">
						<div class="min-w-0 flex-1 basis-48 space-y-1.5">
							<Label for="invite-email">{m.invite_email()}</Label>
							<Input id="invite-email" type="email" dir="ltr" required bind:value={inviteEmail} aria-invalid={inviteError ? 'true' : undefined} />
						</div>
						<Select
						bind:value={inviteRole}
						aria-label={m.role()}
						class="w-auto"
						options={[
							...(isOwner ? [{ value: 'admin', label: m.admin_role() }] : []),
							{ value: 'member', label: m.member_role() },
							{ value: 'viewer', label: m.viewer_role() }
						]}
					/>
						<Button type="submit" disabled={invite.isPending} aria-busy={invite.isPending}>
							{#if invite.isPending}<LoaderCircle class="animate-spin motion-reduce:animate-none" /> {m.saving()}{:else}{m.send_invite()}{/if}
						</Button>
					</div>
					{#if inviteError}
						<p class="text-sm font-medium text-destructive" role="alert">{inviteError}</p>
					{/if}
					{#if lastInvitePath}
						<div class="flex flex-wrap items-center gap-2">
							<p class="type-meta min-w-0 flex-1 truncate rounded-md bg-muted p-3" dir="ltr">{lastInvitePath}</p>
							<Button type="button" variant="outline" size="sm" onclick={copyInvite}>{m.copy_link()}</Button>
						</div>
					{/if}
				</form>

				{#if invitationsQuery.data?.length}
					<h3 class="type-title mt-4 border-t pt-4">{m.invitations()}</h3>
					<ul class="divide-y">
						{#each invitationsQuery.data as invitation (invitation.id)}
							<li class="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
								<span class="min-w-0">
									<span class="block truncate font-medium" dir="ltr">{invitation.email}</span>
									<span class="type-meta block text-muted-foreground">
										{roleLabel(invitation.role)} · {invitation.status === 'pending' ? m.pending() : invitation.status === 'accepted' ? m.accepted() : invitation.status === 'revoked' ? m.revoked() : m.expired()}
									</span>
								</span>
								{#if invitation.status === 'pending'}
									<Button variant="outline" size="sm" disabled={revokeInvite.isPending} onclick={() => revokeInvite.mutate(invitation.id)}>
										{m.revoke()}
									</Button>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</Card>
			<Card class="min-w-0 p-4 sm:p-5">
				<h2 class="flex items-center gap-2 font-bold"><Wallet class="size-5" /> {m.billing()}</h2>
				{#if billingQuery.isPending}
					<div class="mt-3"><States kind="loading" /></div>
				{:else if billingQuery.isError}
					<States kind="error" onretry={() => billingQuery.refetch()} />
				{:else}
					<p class="mt-2 text-sm text-muted-foreground">{m.payment_mode()}: <bdi>{billingQuery.data?.mode ?? '…'}</bdi></p>
					<Button class="mt-4" variant="secondary" onclick={checkout}>{m.checkout()}</Button>
				{/if}
			</Card>
		</div>
	{/if}
</div>
