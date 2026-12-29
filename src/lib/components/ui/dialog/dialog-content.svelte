<script lang="ts">
	import { DialogContent as UiContent } from '@ui-sdk/svelte/dialog';
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children, ...rest }: { class?: string; children: Snippet } & Record<string, unknown> = $props();
</script>

<UiContent
	class={cn('fixed start-1/2 top-[8dvh] z-[61] max-h-[84dvh] w-[min(32rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto rounded-lg border bg-popover p-3 text-popover-foreground shadow-lift rtl:translate-x-1/2', cls)}
	{...rest}
>
	{@render children()}
</UiContent>
