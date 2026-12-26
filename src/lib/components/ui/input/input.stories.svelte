<script module>
	import preview from '../../../../../.storybook/preview';
	import Input from './input.svelte';

	const { Story } = preview.meta({
		title: 'UI/Input',
		component: Input,
		tags: ['autodocs'],
		args: { placeholder: 'name@example.com' }
	});
</script>

<Story name="Default" args={{ type: 'email', 'aria-label': 'البريد الإلكتروني' }} />
<Story name="Password" args={{ type: 'password', placeholder: 'كلمة المرور', 'aria-label': 'كلمة المرور' }} />
<Story name="Disabled" args={{ type: 'text', disabled: true, placeholder: 'معطّل', 'aria-label': 'معطّل' }} />
