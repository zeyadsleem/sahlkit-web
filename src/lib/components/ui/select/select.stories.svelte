<script module>
	import preview from '../../../../../.storybook/preview';
	import Select from './select.svelte';

	const { Story } = preview.meta({ title: 'UI/Select', component: Select, tags: ['autodocs'] });
	const roles = [
		{ value: 'owner', label: 'مالك' },
		{ value: 'admin', label: 'أدمن' },
		{ value: 'member', label: 'عضو' },
		{ value: 'viewer', label: 'مشاهد' }
	];
</script>

<Story name="Default" args={{ options: roles, value: 'member', 'aria-label': 'الدور' }} />
<Story name="Placeholder" args={{ options: roles, placeholder: 'اختر الدور', 'aria-label': 'الدور' }} />
<Story name="Disabled" args={{ options: roles, value: 'owner', disabled: true, 'aria-label': 'الدور' }} />
