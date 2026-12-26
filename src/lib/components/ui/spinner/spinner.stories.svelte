<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Spinner from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Spinner',
		component: Spinner.Spinner,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ 'aria-label': 'جارٍ التحميل' }}>
	
</Story>

<Story name="Dark" args={{ 'aria-label': 'جارٍ التحميل', class: 'dark bg-background text-foreground' }}>
	
</Story>
