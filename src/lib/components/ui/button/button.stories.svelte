<script module>
	import preview from '../../../../../.storybook/preview';
	import Button from './button.svelte';

	const { Story } = preview.meta({
		title: 'UI/Button',
		component: Button,
		tags: ['autodocs'],
		argTypes: {
			variant: {
				control: { type: 'select' },
				options: ['default', 'secondary', 'outline', 'ghost', 'destructive', 'gold']
			},
			size: { control: { type: 'select' }, options: ['default', 'sm', 'lg', 'icon'] }
		}
	});
</script>

<Story name="Default" args={{ variant: 'default' }}>احجز الآن</Story>
<Story name="Secondary" args={{ variant: 'secondary' }}>ثانوي</Story>
<Story name="Outline" args={{ variant: 'outline' }}>EN / عربي</Story>
<Story name="Ghost" args={{ variant: 'ghost' }}>تسجيل الدخول</Story>
<Story name="Destructive" args={{ variant: 'destructive' }}>حذف</Story>
<Story name="Gold" args={{ variant: 'gold' }}>VIP</Story>
<Story name="Large" args={{ variant: 'default', size: 'lg' }}>ابدأ مجانًا</Story>
<Story name="Small" args={{ variant: 'outline', size: 'sm' }}>صغير</Story>
<Story name="Disabled" args={{ variant: 'default', disabled: true }}>معطّل</Story>
<Story name="Link" args={{ variant: 'default', href: '/login' }}>رابط</Story>
