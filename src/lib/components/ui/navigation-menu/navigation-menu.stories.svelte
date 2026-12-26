<script module>
	import preview from '../../../../../.storybook/preview';
	import * as NavigationMenu from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/NavigationMenu',
		component: NavigationMenu.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<NavigationMenu.List><NavigationMenu.Item><NavigationMenu.Trigger>الخدمات</NavigationMenu.Trigger><NavigationMenu.Content><NavigationMenu.Link href="/">الحجوزات</NavigationMenu.Link></NavigationMenu.Content></NavigationMenu.Item><NavigationMenu.Item><NavigationMenu.Link href="/">الأسعار</NavigationMenu.Link></NavigationMenu.Item></NavigationMenu.List>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<NavigationMenu.List><NavigationMenu.Item><NavigationMenu.Trigger>الخدمات</NavigationMenu.Trigger><NavigationMenu.Content><NavigationMenu.Link href="/">الحجوزات</NavigationMenu.Link></NavigationMenu.Content></NavigationMenu.Item><NavigationMenu.Item><NavigationMenu.Link href="/">الأسعار</NavigationMenu.Link></NavigationMenu.Item></NavigationMenu.List>
</Story>
