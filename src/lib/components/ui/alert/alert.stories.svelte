<script module>
	import preview from '../../../../../.storybook/preview';
	import Alert from './alert.svelte';

	const { Story } = preview.meta({
		title: 'UI/Alert',
		component: Alert,
		tags: ['autodocs'],
		argTypes: {
			variant: {
				control: { type: 'select' },
				options: ['default', 'info', 'success', 'warning', 'destructive']
			}
		}
	});
</script>

<Story name="Default" args={{ variant: 'default', title: 'تنبيه' }}>
	<p>راجع إعدادات المنظمة قبل النشر.</p>
</Story>
<Story name="Info" args={{ variant: 'info', title: 'معلومة' }}>
	<p>الحجوزات بتتأكد تلقائيًا بعد الدفع.</p>
</Story>
<Story name="Success" args={{ variant: 'success', title: 'تم الحفظ' }}>
	<p>اتحفظت التعديلات بنجاح.</p>
</Story>
<Story name="Warning" args={{ variant: 'warning', title: 'اقترب الحد' }}>
	<p>باقي ٣ مقاعد بس في الباقة الحالية.</p>
</Story>
<Story name="Destructive" args={{ variant: 'destructive', title: 'فشل الدفع' }}>
	<p>محاولة الدفع اترفضت، جرّب وسيلة تانية.</p>
</Story>
<Story name="Dismissible" args={{ variant: 'info', title: 'جديد', dismissible: true }}>
	<p>اضغط إغلاق — دي قصة تفاعلية، التنبيه بيختفي فعلًا.</p>
</Story>
<Story name="Dark" args={{ variant: 'warning', title: 'وضع داكن', class: 'dark bg-background text-foreground' }}>
	<p>نفس المكون بمتغيرات الوضع الداكن (class dark على العنصر).</p>
</Story>
