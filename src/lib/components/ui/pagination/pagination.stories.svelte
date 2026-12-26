<script module>
	import preview from '../../../../../.storybook/preview';
	import PaginationDemo from './pagination-demo.svelte';

	const { Story } = preview.meta({
		title: 'UI/Pagination',
		component: PaginationDemo,
		tags: ['autodocs']
	});
</script>

<Story name="Default" />
