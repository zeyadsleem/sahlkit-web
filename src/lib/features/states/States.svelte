<script lang="ts">
	import { Inbox, TriangleAlert } from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Skeleton } from '#lib/components/ui/skeleton/index.ts';

	let {
		kind,
		message,
		onretry
	}: { kind: 'loading' | 'empty' | 'error'; message?: string; onretry?: () => void } = $props();
</script>

{#if kind === 'loading'}
	<div class="space-y-3" role="status" aria-label={m.loading()}>
		<Skeleton class="h-11 w-full" />
		<Skeleton class="h-11 w-4/5" />
		<Skeleton class="h-11 w-3/5" />
	</div>
{:else if kind === 'empty'}
	<div class="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
		<Inbox class="size-8" />
		<p class="text-sm">{message ?? m.no_results()}</p>
	</div>
{:else}
	<div class="flex flex-col items-center gap-3 py-10 text-center" role="alert">
		<TriangleAlert class="size-8 text-destructive" />
		<p class="text-sm text-muted-foreground">{message ?? m.load_error()}</p>
		{#if onretry}
			<Button variant="outline" onclick={onretry}>{m.retry()}</Button>
		{/if}
	</div>
{/if}
