<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let {
		class: cls,
		align = 'start',
		children
	}: { class?: string; align?: 'start' | 'center' | 'end'; children?: Snippet } = $props();
	const aligns = { start: 'text-start', center: 'text-center', end: 'text-end' };
</script>

<th
	scope="col"
	class={cn(
		'h-11 px-4 align-middle font-bold whitespace-nowrap text-muted-foreground',
		aligns[align],
		cls
	)}
>
	{@render children?.()}
</th>
