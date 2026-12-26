<script module>
	import preview from '../../../../../.storybook/preview';
	import * as ContextMenu from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/ContextMenu',
		component: ContextMenu.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<ContextMenu.Trigger><div class="grid h-32 w-64 place-items-center rounded-2xl border border-dashed">كليك يمين هنا</div></ContextMenu.Trigger><ContextMenu.Content><ContextMenu.Item>تعديل</ContextMenu.Item><ContextMenu.Item>نسخ</ContextMenu.Item><ContextMenu.Separator /><ContextMenu.Item variant="destructive">حذف</ContextMenu.Item></ContextMenu.Content>
</Story>

