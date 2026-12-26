<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Marker from './index.ts';
	import { Info } from '@lucide/svelte';
	const { Story } = preview.meta({
		title: 'UI/Marker',
		component: Marker.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Marker.Icon><Info /></Marker.Icon><Marker.Content>تم تحديث الحالة</Marker.Content>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Marker.Icon><Info /></Marker.Icon><Marker.Content>تم تحديث الحالة</Marker.Content>
</Story>
