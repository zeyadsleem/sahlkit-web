<script lang="ts">
	import { onMount } from 'svelte';
	import { createQuery } from '@tanstack/svelte-query';
	import { Search, X, Package, Users, Bell } from '@lucide/svelte';
	import { rpc } from '#lib/rpc-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Input, InputGroup } from '#lib/components/ui/input/index.ts';
	import { States } from '#lib/features/states/index.ts';

	let open = $state(false);
	let dialogEl = $state<HTMLElement | null>(null);

	// Focus the field when the dialog opens (autofocus attr alone is
	// unreliable once the dialog mounts after a click).
	$effect(() => {
		if (open && dialogEl) dialogEl.querySelector('input')?.focus();
	});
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
			if (event.key === 'Escape') open = false;
		};
		addEventListener('keydown', handler);
		return () => {
			removeEventListener('keydown', handler);
			clearTimeout(timer);
		};
	});
</script>

<Button variant="ghost" size="icon" aria-label={m.search()} aria-haspopup="dialog" aria-expanded={open} title={m.search_hint()} onclick={() => (open = true)}>
	<Search />
</Button>

{#if open}
	<div class="fixed inset-0 z-[60] bg-black/50 p-3 pt-[8dvh]" role="presentation" onclick={() => (open = false)}>
		<div
			bind:this={dialogEl}
			class="mx-auto max-h-[84dvh] w-full max-w-lg overflow-y-auto rounded-lg border bg-popover p-3 text-popover-foreground shadow-soft"
			role="dialog"
			aria-modal="true"
			aria-label={m.search()}
			onclick={(e) => e.stopPropagation()}
			tabindex="-1"
		>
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
				<Button variant="ghost" size="icon" aria-label={m.close()} onclick={() => (open = false)}>
					<X />
				</Button>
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
		</div>
	</div>
{/if}
