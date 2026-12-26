<script lang="ts">
	import { page } from '$app/state';
	import { invalidateAll } from '$app/navigation';
	import { Compass, Lock, ServerCrash, House, RotateCcw } from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';

	const status = $derived(page.status);
	const copy = $derived(
		status === 404
			? { title: m.error_404_title(), body: m.error_404_body() }
			: status === 403
				? { title: m.error_403_title(), body: m.error_403_body() }
				: { title: m.error_500_title(), body: m.error_500_body() }
	);
</script>

<section class="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
	<div
		class="animate-in fade-in zoom-in-95 bg-accent text-accent-foreground mb-6 grid size-20 place-items-center rounded-3xl duration-500"
		aria-hidden="true"
	>
		{#if status === 404}
			<Compass class="size-10" />
		{:else if status === 403}
			<Lock class="size-10" />
		{:else}
			<ServerCrash class="size-10" />
		{/if}
	</div>
	<p class="text-muted-foreground animate-in fade-in slide-in-from-bottom-2 text-sm font-bold tracking-widest duration-500">
		{status}
	</p>
	<h1 class="animate-in fade-in slide-in-from-bottom-2 mt-2 text-3xl font-extrabold duration-500">
		{copy.title}
	</h1>
	<p class="text-muted-foreground animate-in fade-in slide-in-from-bottom-2 mt-3 leading-relaxed duration-700">
		{copy.body}
	</p>
	<div class="animate-in fade-in slide-in-from-bottom-2 mt-8 flex flex-wrap justify-center gap-3 duration-700">
		<Button href="/"><House /> {m.error_home()}</Button>
		{#if status !== 404}
			<Button variant="outline" onclick={() => invalidateAll()}><RotateCcw /> {m.error_retry()}</Button>
		{/if}
	</div>
</section>
