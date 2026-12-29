<script lang="ts">
	import { PopoverDescription as UiDescription } from '@ui-sdk/svelte/popover';
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<UiDescription class={cn('text-sm leading-relaxed text-muted-foreground', cls)}>{@render children()}</UiDescription>
