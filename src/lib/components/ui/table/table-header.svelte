<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<thead class={cn('[&_tr]:border-b [&_tr]:bg-muted/60', cls)}>{@render children()}</thead>
