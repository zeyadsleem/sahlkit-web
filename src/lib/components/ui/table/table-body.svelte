<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<tbody class={cn('[&_tr:last-child]:border-0', cls)}>{@render children()}</tbody>
