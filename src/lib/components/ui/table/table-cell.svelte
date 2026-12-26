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

<td class={cn('px-4 py-3 align-middle', aligns[align], cls)}>{@render children?.()}</td>
