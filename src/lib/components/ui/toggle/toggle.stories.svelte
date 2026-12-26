<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Toggle from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Toggle',
		component: Toggle.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ 'aria-label': 'غامق' }}>
	غامق
</Story>

<Story name="Dark" args={{ 'aria-label': 'غامق', class: 'dark bg-background text-foreground' }}>
	غامق
</Story>
