<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Popover from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Popover',
		component: Popover.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Popover.Trigger>افتح</Popover.Trigger><Popover.Content><p class="text-sm">محتوى منبثق صغير.</p></Popover.Content>
</Story>

