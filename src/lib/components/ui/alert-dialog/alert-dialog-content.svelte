<script lang="ts">
	import { AlertDialogContent as UiContent } from '@ui-sdk/svelte/alert-dialog';
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<UiContent class={cn('fixed start-1/2 top-1/2 z-[61] w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-lg border bg-popover p-5 text-popover-foreground shadow-lift rtl:translate-x-1/2', cls)}>
	{@render children()}
</UiContent>
