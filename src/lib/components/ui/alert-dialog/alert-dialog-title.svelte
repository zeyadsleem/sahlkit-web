<script lang="ts">
	import { AlertDialogTitle as UiTitle } from '@ui-sdk/svelte/alert-dialog';
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<UiTitle class={cn('font-display text-lg font-bold', cls)}>{@render children()}</UiTitle>
