<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Bubble from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Bubble',
		component: Bubble.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Bubble.Content>أهلًا، الحجز اتأكد ✅</Bubble.Content>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Bubble.Content>أهلًا، الحجز اتأكد ✅</Bubble.Content>
</Story>
