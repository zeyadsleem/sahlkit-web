<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Empty from './index.ts';
	import { CalendarX } from '@lucide/svelte';
	import { Button } from '../button/index.ts';
	const { Story } = preview.meta({
		title: 'UI/Empty',
		component: Empty.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Empty.Header><Empty.Media variant="icon"><CalendarX /></Empty.Media><Empty.Title>لا توجد حجوزات</Empty.Title><Empty.Description>أول حجز هيظهر هنا.</Empty.Description></Empty.Header><Empty.Content><Button>حجز جديد</Button></Empty.Content>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Empty.Header><Empty.Media variant="icon"><CalendarX /></Empty.Media><Empty.Title>لا توجد حجوزات</Empty.Title><Empty.Description>أول حجز هيظهر هنا.</Empty.Description></Empty.Header><Empty.Content><Button>حجز جديد</Button></Empty.Content>
</Story>
