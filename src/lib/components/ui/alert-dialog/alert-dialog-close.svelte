<script lang="ts">
	import { AlertDialogClose as UiClose } from '@ui-sdk/svelte/alert-dialog';
	import { cn } from '#lib/utils.ts';
	import { buttonVariants, type ButtonSize, type ButtonVariant } from '../button/button-variants.ts';
	import type { Snippet } from 'svelte';
	let { variant = 'outline', size = 'default', value, class: cls, children, ...rest }: { variant?: ButtonVariant; size?: ButtonSize; value?: string; class?: string; children: Snippet } & Record<string, unknown> = $props();
</script>

<UiClose {value} class={cn(buttonVariants({ variant, size }), cls)} {...rest}>{@render children()}</UiClose>
