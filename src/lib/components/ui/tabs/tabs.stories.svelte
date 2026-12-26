<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Tabs from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Tabs',
		component: Tabs.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ value: 'bookings', class: 'w-72 max-w-full' }}>
	<Tabs.List><Tabs.Trigger value="bookings">الحجوزات</Tabs.Trigger><Tabs.Trigger value="clients">العملاء</Tabs.Trigger></Tabs.List><Tabs.Content value="bookings"><p class="pt-3 text-sm">قائمة الحجوزات</p></Tabs.Content><Tabs.Content value="clients"><p class="pt-3 text-sm">قائمة العملاء</p></Tabs.Content>
</Story>
