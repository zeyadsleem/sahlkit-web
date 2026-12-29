<script lang="ts">
	import { PopoverContent as UiContent } from '@ui-sdk/svelte/popover';
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, side = 'bottom', align = 'end', sideOffset = 8, children, ...rest }: { class?: string; side?: 'top' | 'bottom' | 'left' | 'right'; align?: 'start' | 'center' | 'end'; sideOffset?: number; children: Snippet } & Record<string, unknown> = $props();
</script>

<UiContent {side} {align} {sideOffset} class={cn('z-[60] w-[min(92vw,360px)] rounded-lg border bg-popover p-3 text-popover-foreground shadow-lift', cls)} {...rest}>
	{@render children()}
</UiContent>
