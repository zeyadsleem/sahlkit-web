<script module>
	import preview from '../../../../../.storybook/preview';
	import CalendarDemo from './calendar-demo.svelte';

	const { Story } = preview.meta({
		title: 'UI/Calendar',
		component: CalendarDemo,
		tags: ['autodocs']
	});
</script>

<Story name="تقويم عربي" />
