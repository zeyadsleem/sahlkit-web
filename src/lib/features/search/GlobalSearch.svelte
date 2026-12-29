<script lang="ts">
	import { onMount } from 'svelte';
	import { createQuery } from '@tanstack/svelte-query';
	import { Search, X, Package, Users, Bell } from '@lucide/svelte';
	import { rpc } from '#lib/rpc-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Input, InputGroup } from '#lib/components/ui/input/index.ts';
	import { States } from '#lib/features/states/index.ts';
	import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '#lib/components/ui/dialog/index.ts';

	let open = $state(false);
	let q = $state('');
	let debounced = $state('');
	let timer: ReturnType<typeof setTimeout> | undefined;

	function onInput(event: Event & { currentTarget: HTMLInputElement }) {
		q = event.currentTarget.value;
		clearTimeout(timer);
		timer = setTimeout(() => (debounced = q.trim()), 250);
	}

	const query = createQuery(() => ({
		queryKey: ['search', debounced],
		enabled: open && debounced.length >= 2,
		queryFn: () => rpc.search.query({ q: debounced })
	}));
	const empty = $derived(
		query.data &&
			!query.data.items.length &&
			!query.data.members.length &&
			!query.data.notifications.length
	);

	onMount(() => {
		const handler = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault();
				open = !open;
			}
			};
		addEventListener('keydown', handler);
		return () => {
			removeEventListener('keydown', handler);
			clearTimeout(timer);
		};
	});
</script>

<Dialog bind:open>
	<DialogTrigger variant="ghost" size="icon" class="shrink-0" aria-label={m.search()} title={m.search_hint()}>
		<Search />
	</DialogTrigger>
	<DialogBackdrop />
	<DialogContent class="max-w-lg" aria-label={m.search()}>
		<DialogTitle class="sr-only">{m.search()}</DialogTitle>
		<div class="flex items-center gap-2">
			<InputGroup>
				{#snippet icon()}<Search />{/snippet}
				<Input
					class="ps-11"
					placeholder={m.search_global()}
					value={q}
					oninput={onInput}
					aria-label={m.search()}
				/>
			</InputGroup>
			<DialogClose aria-label={m.close()}>
				<X />
			</DialogClose>
		</div>
<div class="mt-2 max-h-[60dvh] overflow-y-auto">
				{#if debounced.length < 2}
					<p class="px-2 py-6 text-center text-sm text-muted-foreground">{m.search_hint()}</p>
				{:else if query.isPending}
					<States kind="loading" />
				{:else if query.isError}
					<States kind="error" onretry={() => query.refetch()} />
				{:else if empty}
					<States kind="empty" />
				{:else if query.data}
					{#if query.data.items.length}
						<h3 class="flex items-center gap-1.5 px-2 pt-2 type-label-md font-bold text-muted-foreground"><Package class="size-4" /> {m.items()}</h3>
						<ul>
							{#each query.data.items as item (item.id)}
								<li><a href="/admin" class="flex min-h-11 items-center rounded-lg px-2 text-sm hover:bg-accent/60" onclick={() => (open = false)}>{item.title} <span class="ms-2 type-label-md text-muted-foreground">{item.status}</span></a></li>
							{/each}
						</ul>
					{/if}
					{#if query.data.members.length}
						<h3 class="flex items-center gap-1.5 px-2 pt-2 type-label-md font-bold text-muted-foreground"><Users class="size-4" /> {m.members()}</h3>
						<ul>
							{#each query.data.members as member (member.userId)}
								<li><a href="/admin" class="flex min-h-11 items-center rounded-lg px-2 text-sm hover:bg-accent/60" onclick={() => (open = false)}>{member.name} <span class="ms-2 truncate type-label-md text-muted-foreground" dir="ltr">{member.email}</span></a></li>
							{/each}
						</ul>
					{/if}
					{#if query.data.notifications.length}
						<h3 class="flex items-center gap-1.5 px-2 pt-2 type-label-md font-bold text-muted-foreground"><Bell class="size-4" /> {m.notifications()}</h3>
						<ul>
							{#each query.data.notifications as n (n.id)}
								<li><a href={n.href ?? '/notifications'} class="flex min-h-11 items-center rounded-lg px-2 text-sm hover:bg-accent/60" onclick={() => (open = false)}>{n.title}</a></li>
							{/each}
						</ul>
					{/if}
				{/if}
			</div>
</DialogContent>
</Dialog>
