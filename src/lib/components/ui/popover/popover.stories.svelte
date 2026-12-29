<script module>
	import preview from '../../../../../.storybook/preview';
	import Popover from './popover.svelte';
	const { Story } = preview.meta({ title: 'UI/Popover', component: Popover, tags: ['autodocs'] });
</script>

<script>
	import PopoverTrigger from './popover-trigger.svelte';
	import PopoverContent from './popover-content.svelte';
	import PopoverTitle from './popover-title.svelte';
	import PopoverDescription from './popover-description.svelte';
</script>

<Story name="Default">
	<Popover>
		<PopoverTrigger variant="outline" size="default">الإشعارات</PopoverTrigger>
		<PopoverContent>
			<PopoverTitle>لا إشعارات جديدة</PopoverTitle>
			<PopoverDescription>كل شيء محدث.</PopoverDescription>
		</PopoverContent>
	</Popover>
</Story>
