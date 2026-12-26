<script module>
	import preview from '../../../../../.storybook/preview';
	import Badge from './badge.svelte';

	const { Story } = preview.meta({
		title: 'UI/Badge',
		component: Badge,
		tags: ['autodocs'],
		argTypes: {
			variant: {
				control: { type: 'select' },
				options: ['default', 'secondary', 'outline', 'gold', 'danger', 'success']
			}
		}
	});
</script>

<Story name="Default" args={{ variant: 'default' }}>نشط</Story>
<Story name="Secondary" args={{ variant: 'secondary' }}>مسودة</Story>
<Story name="Outline" args={{ variant: 'outline' }}>مؤرشف</Story>
<Story name="Gold" args={{ variant: 'gold' }}>VIP</Story>
<Story name="Danger" args={{ variant: 'danger' }}>ملغي</Story>
<Story name="Success" args={{ variant: 'success' }}>مؤكد</Story>
