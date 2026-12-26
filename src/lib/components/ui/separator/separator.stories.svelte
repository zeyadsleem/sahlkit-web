<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Separator from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Separator',
		component: Separator.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-64', 'aria-label': 'فاصل' }}>
	
</Story>
