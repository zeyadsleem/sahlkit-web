<script module>
	import preview from '../../../../../.storybook/preview';
	import Checkbox from './checkbox.svelte';
	const { Story } = preview.meta({ title: 'UI/Checkbox', component: Checkbox, tags: ['autodocs'] });
</script>

<Story name="Unchecked" args={{ label: 'تحديد العنصر' }} />
<Story name="Checked" args={{ label: 'محدد', checked: true }} />
<Story name="Indeterminate" args={{ label: 'تحديد جزئي', checked: 'indeterminate' }} />
<Story name="Disabled" args={{ label: 'معطّل', checked: true, disabled: true }} />
