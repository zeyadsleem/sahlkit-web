<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Dialog from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Dialog',
		component: Dialog.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Dialog.Trigger>فتح الحوار</Dialog.Trigger><Dialog.Content><Dialog.Header><Dialog.Title>حجز جديد</Dialog.Title><Dialog.Description>املأ البيانات لتأكيد الحجز.</Dialog.Description></Dialog.Header><Dialog.Footer><Dialog.Close>إغلاق</Dialog.Close></Dialog.Footer></Dialog.Content>
</Story>

