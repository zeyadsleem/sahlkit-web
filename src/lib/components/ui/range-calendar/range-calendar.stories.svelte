<script module>
	import preview from '../../../../../.storybook/preview';
	import * as RangeCalendar from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/RangeCalendar',
		component: RangeCalendar.RangeCalendar,
		tags: ['autodocs']
	});
</script>

<Story name="تقويم عربي" args={{ locale: 'ar-EG' }}>
	
</Story>
