<script lang="ts">
	import { AlertDialogDescription as UiDescription } from '@ui-sdk/svelte/alert-dialog';
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<UiDescription class={cn('text-sm leading-relaxed text-muted-foreground', cls)}>{@render children()}</UiDescription>
