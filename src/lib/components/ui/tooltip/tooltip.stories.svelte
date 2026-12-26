<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Tooltip from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Tooltip',
		component: Tooltip.Provider,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Tooltip.Root><Tooltip.Trigger>مرّر فوقي</Tooltip.Trigger><Tooltip.Content>تلميح سريع</Tooltip.Content></Tooltip.Root>
</Story>

