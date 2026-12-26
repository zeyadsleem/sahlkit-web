<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Menubar from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Menubar',
		component: Menubar.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Menubar.Menu><Menubar.Trigger>ملف</Menubar.Trigger><Menubar.Content><Menubar.Item>جديد</Menubar.Item><Menubar.Item>فتح</Menubar.Item></Menubar.Content></Menubar.Menu><Menubar.Menu><Menubar.Trigger>عرض</Menubar.Trigger><Menubar.Content><Menubar.Item>تكبير</Menubar.Item></Menubar.Content></Menubar.Menu>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Menubar.Menu><Menubar.Trigger>ملف</Menubar.Trigger><Menubar.Content><Menubar.Item>جديد</Menubar.Item><Menubar.Item>فتح</Menubar.Item></Menubar.Content></Menubar.Menu><Menubar.Menu><Menubar.Trigger>عرض</Menubar.Trigger><Menubar.Content><Menubar.Item>تكبير</Menubar.Item></Menubar.Content></Menubar.Menu>
</Story>
