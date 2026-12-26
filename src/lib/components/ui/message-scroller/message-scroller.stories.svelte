<script module>
	import preview from '../../../../../.storybook/preview';
	import MessageScrollerDemo from './message-scroller-demo.svelte';

	const { Story } = preview.meta({
		title: 'UI/MessageScroller',
		component: MessageScrollerDemo,
		tags: ['autodocs']
	});
</script>

<Story name="Default" />
