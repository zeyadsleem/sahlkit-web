<script lang="ts">
	import { AlertDialogTrigger as UiTrigger } from '@ui-sdk/svelte/alert-dialog';
	import { cn } from '#lib/utils.ts';
	import { buttonVariants, type ButtonSize, type ButtonVariant } from '../button/button-variants.ts';
	import type { Snippet } from 'svelte';
	let { variant, size, class: cls, children, ...rest }: { variant?: ButtonVariant; size?: ButtonSize; class?: string; children: Snippet } & Record<string, unknown> = $props();
</script>

<UiTrigger class={cn(buttonVariants({ variant, size }), cls)} {...rest}>{@render children()}</UiTrigger>
