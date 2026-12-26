<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Collapsible from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Collapsible',
		component: Collapsible.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-80' }}>
	<Collapsible.Trigger>إظهار التفاصيل</Collapsible.Trigger><Collapsible.Content><p class="pt-2 text-sm text-muted-foreground">تفاصيل إضافية عن الحجز.</p></Collapsible.Content>
</Story>
