<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Item from './index.ts';
	import { CalendarCheck } from '@lucide/svelte';
	import { Button } from '../button/index.ts';
	const { Story } = preview.meta({
		title: 'UI/Item',
		component: Item.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-72 max-w-full' }}>
	<Item.Media variant="icon"><CalendarCheck /></Item.Media><Item.Content><Item.Title>حجز مؤكد</Item.Title><Item.Description>اليوم ٥ مساءً</Item.Description></Item.Content><Item.Actions><Button size="sm" variant="outline">عرض</Button></Item.Actions>
</Story>
