<script module>
	import preview from '../../../../../.storybook/preview';
	import * as ScrollArea from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/ScrollArea',
		component: ScrollArea.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'h-48 w-64 rounded-2xl border' }}>
	<div class="space-y-2 p-4">{#each Array.from({ length: 12 }, (_, i) => i + 1) as n (n)}<p>عنصر {n}</p>{/each}</div>
</Story>
