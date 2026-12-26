<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let {
		class: cls,
		selected = false,
		children
	}: { class?: string; selected?: boolean; children: Snippet } = $props();
</script>

<tr
	data-state={selected ? 'selected' : undefined}
	class={cn(
		'border-b transition-colors hover:bg-accent/50 data-[state=selected]:bg-primary/10',
		cls
	)}
>
	{@render children()}
</tr>
