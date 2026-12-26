<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Checkbox from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Checkbox',
		component: Checkbox.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ checked: true, 'aria-label': 'موافق' }}>
	
</Story>

<Story name="Dark" args={{ checked: true, 'aria-label': 'موافق', class: 'dark bg-background text-foreground' }}>
	
</Story>
