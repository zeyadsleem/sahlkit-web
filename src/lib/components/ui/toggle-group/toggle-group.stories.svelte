<script module>
	import preview from '../../../../../.storybook/preview';
	import * as ToggleGroup from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/ToggleGroup',
		component: ToggleGroup.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ type: 'single', value: 'week' }}>
	<ToggleGroup.Item value="day">يوم</ToggleGroup.Item><ToggleGroup.Item value="week">أسبوع</ToggleGroup.Item><ToggleGroup.Item value="month">شهر</ToggleGroup.Item>
</Story>

<Story name="Dark" args={{ type: 'single', value: 'week', class: 'dark bg-background text-foreground' }}>
	<ToggleGroup.Item value="day">يوم</ToggleGroup.Item><ToggleGroup.Item value="week">أسبوع</ToggleGroup.Item><ToggleGroup.Item value="month">شهر</ToggleGroup.Item>
</Story>
