<script module>
	import preview from '../../../../../.storybook/preview';
	import Label from './label.svelte';

	const { Story } = preview.meta({ title: 'UI/Label', component: Label, tags: ['autodocs'] });
</script>

<Story name="Default" args={{ for: 'email' }}>البريد الإلكتروني</Story>
