<script module>
	import preview from '../../../../../.storybook/preview';
	import Switch from './switch.svelte';

	const { Story } = preview.meta({
		title: 'UI/Switch',
		component: Switch,
		tags: ['autodocs'],
		args: { label: 'إشعارات داخل التطبيق' }
	});
</script>

<Story name="Off" args={{ checked: false }} />
<Story name="On" args={{ checked: true }} />
<Story name="Disabled" args={{ checked: true, disabled: true }} />
