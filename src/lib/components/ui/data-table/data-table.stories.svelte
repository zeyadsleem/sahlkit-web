<script module>
	import preview from '../../../../../.storybook/preview';
	import DataTableDemo from './data-table-demo.svelte';

	const { Story } = preview.meta({
		title: 'UI/DataTable',
		component: DataTableDemo,
		tags: ['autodocs']
	});
</script>

<Story name="Default" />
