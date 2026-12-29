<script lang="ts">
	import { Switch as UiSwitch, SwitchThumb } from '@ui-sdk/svelte/switch';
	import { cn } from '#lib/utils.ts';

	let {
		checked = $bindable(false),
		label,
		disabled = false,
		name,
		id,
		class: cls,
		onchange
	}: {
		checked?: boolean;
		label: string;
		disabled?: boolean;
		name?: string;
		id?: string;
		class?: string;
		onchange?: (checked: boolean) => void;
	} = $props();
</script>

<!-- Behavior (keyboard, ARIA, form participation) is UI SDK's; the look is
     the project's identity tokens (docs/design-system.md). -->
<label
	class={cn(
		'flex min-h-11 min-w-0 cursor-pointer items-center gap-3 text-start has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50',
		cls
	)}
>
	<UiSwitch
		bind:checked
		{disabled}
		{name}
		{id}
		aria-label={label}
		onCheckedChange={(next) => onchange?.(next)}
		class="group relative h-7 w-12 shrink-0 cursor-pointer rounded-full bg-muted-foreground/40 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/25 data-[checked]:bg-primary disabled:cursor-not-allowed"
	>
		<SwitchThumb
			class="absolute start-1 top-1 size-5 rounded-full bg-white shadow transition-all group-data-[checked]:start-6"
		/>
	</UiSwitch>
	<span class="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{label}</span>
</label>
