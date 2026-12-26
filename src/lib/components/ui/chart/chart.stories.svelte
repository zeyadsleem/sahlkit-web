<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Chart from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Chart',
		component: Chart.ChartContainer,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ config: { bookings: { label: 'الحجوزات', color: 'var(--primary)' } }, class: 'w-72 max-w-full' }}>
	<div class="grid size-full place-items-center text-muted-foreground">رسم بياني (LayerChart)</div>
</Story>
