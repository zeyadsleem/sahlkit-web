<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children?: Snippet } = $props();
</script>

<caption class={cn('px-4 py-3 text-start text-sm text-muted-foreground', cls)}>
	{@render children?.()}
</caption>
