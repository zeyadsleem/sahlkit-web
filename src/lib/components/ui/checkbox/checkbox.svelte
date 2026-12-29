<script lang="ts">
	import { Checkbox as UiCheckbox, CheckboxIndicator } from '@ui-sdk/svelte/checkbox';
	import { Check, Minus } from '@lucide/svelte';
	import { cn } from '#lib/utils.ts';

	let {
		checked = $bindable(false),
		label,
		disabled = false,
		name,
		id,
		class: cls,
		'aria-label': ariaLabel,
		onchange
	}: {
		checked?: boolean | 'indeterminate';
		label?: string;
		disabled?: boolean;
		name?: string;
		id?: string;
		class?: string;
		'aria-label'?: string;
		onchange?: (checked: boolean | 'indeterminate') => void;
	} = $props();
</script>

<!-- UI SDK behavior, project tokens for the look. -->
<label class={cn('flex min-h-11 min-w-11 cursor-pointer items-center gap-3 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50', cls)}>
	<UiCheckbox
		bind:checked
		{disabled}
		{name}
		{id}
		aria-label={ariaLabel ?? label}
		onCheckedChange={(next) => onchange?.(next)}
		class="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md border border-input bg-card text-primary-foreground transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/25 data-[checked]:border-primary data-[checked]:bg-primary data-[indeterminate]:border-primary data-[indeterminate]:bg-primary disabled:cursor-not-allowed"
	>
		<CheckboxIndicator>
			{#snippet children(state)}
				{#if state.indeterminate}<Minus aria-hidden="true" class="size-4" />{:else}<Check aria-hidden="true" class="size-4" />{/if}
			{/snippet}
		</CheckboxIndicator>
	</UiCheckbox>
	{#if label}<span class="text-sm font-medium">{label}</span>{/if}
</label>
