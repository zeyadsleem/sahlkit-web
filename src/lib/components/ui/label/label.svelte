<script lang="ts">
	import { Label as UiLabel } from '@ui-sdk/svelte/label';
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	import type { HTMLLabelAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		class: cls,
		for: htmlFor,
		children,
		...rest
	}: { class?: string; for?: string; ref?: HTMLLabelElement | null; children: Snippet } & HTMLLabelAttributes =
		$props();
</script>

<UiLabel for={htmlFor} class={cn('type-label-lg', cls)} {...rest}>
	{@render children()}
</UiLabel>
