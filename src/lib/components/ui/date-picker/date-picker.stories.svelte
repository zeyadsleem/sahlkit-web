<script module>
	import preview from '../../../../../.storybook/preview';
	import { DatePicker } from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/DatePicker',
		component: DatePicker,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ placeholder: 'اختر تاريخ الحجز' }}>
	
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	
</Story>
