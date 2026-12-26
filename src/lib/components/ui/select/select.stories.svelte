<script module>
	import preview from '../../../../../.storybook/preview';
	import Select from './select.svelte';

	const { Story } = preview.meta({ title: 'UI/Select', component: Select, tags: ['autodocs'] });
</script>

<Story name="Default" args={{ 'aria-label': 'الدور' }}>
	<option value="owner">مالك</option>
	<option value="admin">أدمن</option>
	<option value="member">عضو</option>
	<option value="viewer">مشاهد</option>
</Story>
