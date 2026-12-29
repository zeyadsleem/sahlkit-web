<script lang="ts">
	import { createQuery, createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { CheckCheck } from '@lucide/svelte';
	import { rpc } from '#lib/rpc-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { States } from '#lib/features/states/index.ts';

	const queryClient = useQueryClient();
	const query = createQuery(() => ({
		queryKey: ['notifications'],
		queryFn: () => rpc.notifications.list()
	}));
	const markRead = createMutation(() => ({
		mutationFn: (id: string) => rpc.notifications.markRead({ id }),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
	}));
	const markAll = createMutation(() => ({
		mutationFn: () => rpc.notifications.markAllRead(),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
	}));
</script>

<div class="mx-auto max-w-2xl space-y-4">
	<header class="flex flex-wrap items-center justify-between gap-3">
		<h1 class="type-page-title">{m.notifications()}</h1>
		{#if (query.data?.unread ?? 0) > 0}
			<Button variant="outline" disabled={markAll.isPending} onclick={() => markAll.mutate()}>
				<CheckCheck /> {m.mark_all_read()}
			</Button>
		{/if}
	</header>
	<Card class="p-2 sm:p-3">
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
							class="flex h-auto min-h-11 w-full items-start justify-start gap-2 whitespace-normal rounded-xl px-3 py-3 text-start hover:bg-accent/60"
							onclick={() => {
								if (!n.read) markRead.mutate(n.id);
								if (n.href) location.href = n.href;
							}}
						>
							{#if !n.read}<span class="mt-1.5 size-2 shrink-0 rounded-full bg-primary"></span>{/if}
							<span class="min-w-0 flex-1">
								<span class="block font-medium leading-snug">{n.title}</span>
								{#if n.body}<span class="block text-sm text-muted-foreground">{n.body}</span>{/if}
								<span class="block type-label-md text-muted-foreground">
									{new Date(n.createdAt).toLocaleString()}
								</span>
							</span>
						</Button>
					</li>
				{/each}
			</ul>
		{/if}
	</Card>
</div>
