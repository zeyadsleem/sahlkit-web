<script lang="ts">
	import { Input as UiInput } from '@ui-sdk/svelte/input';
	import { cn } from '#lib/utils.ts';
	import type { HTMLInputAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null), // registry API compat; UI SDK Input exposes no element ref
		class: cls,
		value = $bindable(),
		disabled,
		defaultValue,
		required,
		readonly,
		...rest
	}: { class?: string; ref?: HTMLElement | null } & HTMLInputAttributes = $props();
</script>

<UiInput
	disabled={disabled ?? undefined}
	required={required ?? undefined}
	readonly={readonly ?? undefined}
	defaultValue={defaultValue == null ? undefined : String(defaultValue)}
	value={value == null ? undefined : String(value)}
	onValueChange={(next) => (value = next)}
	class={cn(
		'flex min-h-11 w-full rounded-md border border-input bg-card type-body-lg px-3.5 py-2.5 shadow-[inset_0_1px_2px_oklch(0.25_0.04_190/0.05)] transition placeholder:text-muted-foreground/80 hover:border-primary/35 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20 disabled:opacity-50 sm:type-body-md',
		cls
	)}
	{...rest}
/>
