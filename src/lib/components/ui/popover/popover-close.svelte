<script lang="ts">
	import { PopoverClose as UiClose } from '@ui-sdk/svelte/popover';
	import { cn } from '#lib/utils.ts';
	import { buttonVariants, type ButtonSize, type ButtonVariant } from '../button/button-variants.ts';
	import type { Snippet } from 'svelte';
	let { variant = 'ghost', size = 'icon', class: cls, children, ...rest }: { variant?: ButtonVariant; size?: ButtonSize; class?: string; children: Snippet } & Record<string, unknown> = $props();
</script>

<UiClose class={cn(buttonVariants({ variant, size }), cls)} {...rest}>{@render children()}</UiClose>
