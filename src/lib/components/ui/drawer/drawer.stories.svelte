<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Drawer from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Drawer',
		component: Drawer.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Drawer.Trigger>فتح الدرج</Drawer.Trigger><Drawer.Content><Drawer.Header><Drawer.Title>تفاصيل الحجز</Drawer.Title><Drawer.Description>معلومات إضافية.</Drawer.Description></Drawer.Header><Drawer.Footer><Drawer.Close>إغلاق</Drawer.Close></Drawer.Footer></Drawer.Content>
</Story>

