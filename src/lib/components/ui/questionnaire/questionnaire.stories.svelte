<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Questionnaire from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Questionnaire',
		component: Questionnaire.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-72 max-w-full' }}>
	<Questionnaire.Progress /><Questionnaire.Item name="goal"><Questionnaire.Title>هدفك إيه؟</Questionnaire.Title><Questionnaire.Choices><Questionnaire.Choice value="bookings">حجوزات أكثر</Questionnaire.Choice><Questionnaire.Choice value="time">توفير وقت</Questionnaire.Choice></Questionnaire.Choices></Questionnaire.Item>
</Story>
