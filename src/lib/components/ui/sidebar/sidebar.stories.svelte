<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Sidebar from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Sidebar',
		component: Sidebar.Provider,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Sidebar.Root><Sidebar.Header><span class="font-bold">سهل كيت</span></Sidebar.Header><Sidebar.Content><Sidebar.Menu><Sidebar.MenuItem><Sidebar.MenuButton>الحجوزات</Sidebar.MenuButton></Sidebar.MenuItem><Sidebar.MenuItem><Sidebar.MenuButton>العملاء</Sidebar.MenuButton></Sidebar.MenuItem></Sidebar.Menu></Sidebar.Content></Sidebar.Root>
</Story>
