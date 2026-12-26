<script module>
	import preview from '../../../../.storybook/preview';
	import IdentityPreview from './IdentityPreview.svelte';

	const { Story } = preview.meta({
		title: 'Identity/Preview',
		component: IdentityPreview,
		tags: ['autodocs']
	});
</script>

<Story name="معاينة الهوية">
	<div class="p-4"><IdentityPreview /></div>
</Story>
