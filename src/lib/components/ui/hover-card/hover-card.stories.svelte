<script module>
	import preview from '../../../../../.storybook/preview';
	import * as HoverCard from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/HoverCard',
		component: HoverCard.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<HoverCard.Trigger href="/">مرّر فوقي</HoverCard.Trigger><HoverCard.Content><p class="text-sm">بطاقة معاينة سريعة للعميل.</p></HoverCard.Content>
</Story>

