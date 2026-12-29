<script lang="ts">
	import { Slider as UiSlider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from '@ui-sdk/svelte/slider';
	import { cn } from '#lib/utils.ts';

	let {
		value = $bindable(0),
		min = 0,
		max = 100,
		step = 1,
		disabled = false,
		name,
		id,
		class: cls,
		'aria-label': ariaLabel,
		onchange
	}: {
		value?: number;
		min?: number;
		max?: number;
		step?: number;
		disabled?: boolean;
		name?: string;
		id?: string;
		class?: string;
		'aria-label': string;
		onchange?: (value: number) => void;
	} = $props();
</script>

<!-- UI SDK drag/keyboard behavior, project tokens for track and thumb. -->
<UiSlider
	bind:value
	{min}
	{max}
	{step}
	{disabled}
	{name}
	{id}
	aria-label={ariaLabel}
	onValueChange={(next) => onchange?.(Array.isArray(next) ? next[0] : next)}
	class={cn('w-full', cls)}
>
	<SliderControl class="flex min-h-11 w-full cursor-pointer items-center data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50">
		<SliderTrack class="relative h-2 w-full rounded-full bg-muted">
			<SliderIndicator class="absolute h-full rounded-full bg-primary" />
			<SliderThumb
				aria-label={ariaLabel}
				class="size-6 -translate-y-1/2 cursor-grab rounded-full border-2 border-primary bg-card shadow transition focus-within:ring-4 focus-within:ring-ring/25 active:cursor-grabbing"
			/>
		</SliderTrack>
	</SliderControl>
</UiSlider>
