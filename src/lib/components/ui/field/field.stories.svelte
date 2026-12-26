<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Field from './index.ts';
	import { Input } from '../input/index.ts';
	const { Story } = preview.meta({
		title: 'UI/Field',
		component: Field.Field,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-80' }}>
	<Field.Label for="story-name">الاسم</Field.Label><Field.Content><Input id="story-name" placeholder="اسم العميل" /><Field.Description>هيظهر في تأكيد الحجز.</Field.Description></Field.Content>
</Story>
