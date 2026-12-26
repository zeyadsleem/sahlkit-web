<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Slider from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Slider',
		component: Slider.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ type: 'single', value: 40, class: 'w-80', 'aria-label': 'القيمة' }}>
	
</Story>
