<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Progress from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Progress',
		component: Progress.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ value: 66, class: 'w-80', 'aria-label': 'التقدم' }}>
	
</Story>
