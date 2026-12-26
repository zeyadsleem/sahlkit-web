<script module>
	import preview from '../../../../../.storybook/preview';
	import * as DropdownMenu from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/DropdownMenu',
		component: DropdownMenu.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<DropdownMenu.Trigger>القائمة</DropdownMenu.Trigger><DropdownMenu.Content><DropdownMenu.Label>حسابي</DropdownMenu.Label><DropdownMenu.Item>الإعدادات</DropdownMenu.Item><DropdownMenu.Item>الفواتير</DropdownMenu.Item><DropdownMenu.Separator /><DropdownMenu.Item variant="destructive">تسجيل الخروج</DropdownMenu.Item></DropdownMenu.Content>
</Story>

