<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Kbd from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Kbd',
		component: Kbd.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	⌘K حفظ
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	⌘K حفظ
</Story>
