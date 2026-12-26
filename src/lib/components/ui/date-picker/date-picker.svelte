<script lang="ts">
	/**
	 * Date Picker is a docs composition in shadcn-svelte (no registry item):
	 * Popover + Calendar, Arabic formatting by default.
	 */
	import { Calendar as CalendarIcon } from '@lucide/svelte';
	import { DateFormatter, type DateValue } from '@internationalized/date';
	import * as Popover from '../popover/index.ts';
	import { Calendar } from '../calendar/index.ts';
	import { Button } from '../button/index.ts';
	import { cn } from '#lib/utils.ts';

	let {
		value = $bindable(),
		placeholder = 'اختر تاريخًا',
		locale = 'ar-EG',
		class: cls
	}: {
		value?: DateValue;
		placeholder?: string;
		locale?: string;
		class?: string;
	} = $props();

	const formatter = new DateFormatter(locale, { dateStyle: 'long' });
</script>

<Popover.Root>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="outline"
				class={cn('w-64 justify-start text-start font-normal', !value && 'text-muted-foreground', cls)}
			>
				<CalendarIcon class="me-2" />
				{value ? formatter.format(value.toDate('Africa/Cairo')) : placeholder}
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-auto p-0" align="start">
		<Calendar type="single" bind:value {locale} />
	</Popover.Content>
</Popover.Root>
