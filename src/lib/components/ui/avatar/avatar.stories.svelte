<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Avatar from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Avatar',
		component: Avatar.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Avatar.Image src="/favicon.svg" alt="زياد" /><Avatar.Fallback>ز</Avatar.Fallback>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Avatar.Image src="/favicon.svg" alt="زياد" /><Avatar.Fallback>ز</Avatar.Fallback>
</Story>
