<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Sheet from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Sheet',
		component: Sheet.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Sheet.Trigger>فتح اللوحة</Sheet.Trigger><Sheet.Content><Sheet.Header><Sheet.Title>تفاصيل</Sheet.Title><Sheet.Description>محتوى جانبي.</Sheet.Description></Sheet.Header></Sheet.Content>
</Story>

