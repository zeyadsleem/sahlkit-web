<script lang="ts">
	import {
		Select as UiSelect,
		SelectContent,
		SelectItem,
		SelectItemIndicator,
		SelectTrigger,
		SelectValue
	} from '@ui-sdk/svelte/select';
	import { Check, ChevronDown } from '@lucide/svelte';
	import { cn } from '#lib/utils.ts';

	export type SelectOption = { value: string; label: string; disabled?: boolean };

	let {
		options,
		value = $bindable(''),
		placeholder,
		disabled = false,
		required = false,
		name,
		id,
		class: cls,
		'aria-label': ariaLabel,
		onchange
	}: {
		options: SelectOption[];
		value?: string;
		placeholder?: string;
		disabled?: boolean;
		required?: boolean;
		name?: string;
		id?: string;
		class?: string;
		'aria-label'?: string;
		onchange?: (value: string) => void;
	} = $props();
</script>

<!-- Behavior (popup, keyboard, typeahead, ARIA, form value) is UI SDK's;
     trigger/list look is the project's identity tokens. Options are data,
     never hand-copied option behavior from exported Stitch HTML. -->
<UiSelect
	items={options}
	bind:value
	{placeholder}
	{disabled}
	{required}
	{name}
	onValueChange={(next) => {
		if (next != null) onchange?.(next);
	}}
>
	<SelectTrigger
		{id}
		aria-label={ariaLabel}
		class={cn(
			'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-input bg-card px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_oklch(0.25_0.04_190/0.05)] transition hover:border-primary/35 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground',
			cls
		)}
	>
		<SelectValue class="min-w-0 truncate text-start" />
		<ChevronDown aria-hidden="true" />
	</SelectTrigger>
	<SelectContent
		class="z-[70] max-h-72 min-w-44 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lift"
	>
		{#each options as option (option.value)}
			<SelectItem
				value={option.value}
				disabled={option.disabled}
				class="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
			>
				<span class="min-w-0 truncate">{option.label}</span>
				<SelectItemIndicator>
					<Check aria-hidden="true" class="size-4 shrink-0" />
				</SelectItemIndicator>
			</SelectItem>
		{/each}
	</SelectContent>
</UiSelect>
