export { default as Button } from './button.svelte';
export { buttonVariants, type ButtonSize, type ButtonVariant } from './button-variants.ts';
import type { ComponentProps } from 'svelte';
import ButtonComponent from './button.svelte';
export type ButtonProps = ComponentProps<typeof ButtonComponent>;
export type Props = ButtonProps;
