<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<tfoot class={cn('border-t bg-muted/60 font-semibold [&>tr]:last:border-b-0', cls)}>
	{@render children()}
</tfoot>
