<script lang="ts">
	import { createQuery, createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { toast } from 'svelte-sonner';
	import { Bell, CheckCheck } from '@lucide/svelte';
	import { rpc } from '#lib/rpc-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '#lib/components/ui/popover/index.ts';
	import { States } from '#lib/features/states/index.ts';

	const queryClient = useQueryClient();
	let open = $state(false);
	let lastUnread = $state<number | null>(null);

	const query = createQuery(() => ({
		queryKey: ['notifications'],
		queryFn: () => rpc.notifications.list(),
		refetchInterval: 60_000
	}));
	const unread = $derived(query.data?.unread ?? 0);

	// Layer 2 of notifications: toast when the DB inbox gains unread rows.
	$effect(() => {
		if (query.data === undefined) return;
		if (lastUnread !== null && unread > lastUnread) {
			const newest = query.data.notifications.find((n) => !n.read);
			if (newest) toast.info(newest.title);
		}
		lastUnread = unread;
	});

	const markRead = createMutation(() => ({
		mutationFn: (id: string) => rpc.notifications.markRead({ id }),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
	}));
	const markAll = createMutation(() => ({
		mutationFn: () => rpc.notifications.markAllRead(),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
	}));
</script>

<Popover bind:open>
	<PopoverTrigger
		variant="ghost"
		size="icon"
		class="relative shrink-0"
		aria-label={m.notifications()}
	>
		<Bell />
		{#if unread > 0}
			<span
				class="absolute end-0.5 top-0.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 type-label-md font-bold text-white"
				aria-label="{m.unread()}: {unread}">{unread > 99 ? '99+' : unread}</span
			>
		{/if}
	</PopoverTrigger>
	<PopoverContent class="max-h-[calc(100dvh-6rem)] overflow-y-auto" aria-label={m.notifications()}>
		<div class="flex items-center justify-between gap-2">
			<PopoverTitle>{m.notifications()}</PopoverTitle>
			{#if unread > 0}
				<Button variant="ghost" size="sm" disabled={markAll.isPending} onclick={() => markAll.mutate()}>
					<CheckCheck /> {m.mark_all_read()}
				</Button>
			{/if}
		</div>
		<div class="mt-2 max-h-[60dvh] overflow-y-auto">
			{#if query.isPending}
				<States kind="loading" />
			{:else if query.isError}
				<States kind="error" onretry={() => query.refetch()} />
			{:else if !query.data.notifications.length}
				<States kind="empty" message={m.no_notifications()} />
			{:else}
				<ul class="divide-y">
					{#each query.data.notifications as n (n.id)}
						<li>
							<Button
								variant="ghost"
								class="flex h-auto min-h-11 w-full items-start justify-start gap-2 whitespace-normal rounded-lg px-2 py-2.5 text-start hover:bg-accent/60"
								onclick={() => {
									if (!n.read) markRead.mutate(n.id);
									if (n.href) location.href = n.href;
								}}
							>
								{#if !n.read}<span class="mt-1.5 size-2 shrink-0 rounded-full bg-primary"></span>{/if}
								<span class="min-w-0">
									<span class="block text-sm font-medium leading-snug">{n.title}</span>
									{#if n.body}<span class="block truncate type-label-md text-muted-foreground">{n.body}</span>{/if}
								</span>
							</Button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
		<a href="/notifications" class="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold text-primary underline" onclick={() => (open = false)}>
			{m.view_all()}
		</a>
	</PopoverContent>
</Popover>
