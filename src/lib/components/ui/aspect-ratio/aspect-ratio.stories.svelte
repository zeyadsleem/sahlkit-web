<script module>
	import preview from '../../../../../.storybook/preview';
	import * as AspectRatio from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/AspectRatio',
		component: AspectRatio.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ ratio: 16 / 9, class: 'w-72 max-w-full' }}>
	<div class="grid size-full place-items-center rounded-2xl bg-primary/10 font-bold">١٦ : ٩</div>
</Story>
