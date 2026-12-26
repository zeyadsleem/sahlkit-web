<script module lang="ts">
	export { buttonVariants } from './button-variants.ts';
	export type { ButtonSize, ButtonVariant } from './button-variants.ts';
</script>

<script lang="ts">
	import { Button as UiButton } from '@ui-sdk/svelte/button';
	import { cn } from '#lib/utils.ts';
	import { buttonVariants, type ButtonSize, type ButtonVariant } from './button-variants.ts';
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes, HTMLAnchorAttributes } from 'svelte/elements';


	type ButtonProps = {
		variant?: ButtonVariant;
		size?: ButtonSize;
		class?: string;
		href?: string;
		ref?: HTMLButtonElement | HTMLAnchorElement | null;
		children: Snippet;
	} & HTMLButtonAttributes &
		HTMLAnchorAttributes;

	let {
		ref = $bindable(null),
		variant,
		size,
		class: cls,
		href,
		children,
		type = 'button',
		disabled,
		onclick,
		...rest
	}: ButtonProps = $props();
	const classes = $derived(cn(buttonVariants({ variant, size }), cls));
</script>

{#if href}
	<UiButton bind:ref class={classes} disabled={disabled ?? undefined} onclick={onclick
			? (event) =>
					onclick(event as MouseEvent & { currentTarget: HTMLButtonElement & HTMLAnchorElement })
			: undefined} {...rest}>
		{#snippet render({ props })}
			<a {...props} {href}>{@render children()}</a>
		{/snippet}
	</UiButton>
{:else}
	<UiButton bind:ref type={type ?? 'button'} class={classes} disabled={disabled ?? undefined} onclick={onclick
			? (event) =>
					onclick(event as MouseEvent & { currentTarget: HTMLButtonElement & HTMLAnchorElement })
			: undefined} {...rest}>{@render children()}</UiButton>
{/if}
