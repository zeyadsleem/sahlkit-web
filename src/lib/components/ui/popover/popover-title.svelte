<script lang="ts">
	import { PopoverTitle as UiTitle } from '@ui-sdk/svelte/popover';
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<UiTitle class={cn('font-bold', cls)}>{@render children()}</UiTitle>
