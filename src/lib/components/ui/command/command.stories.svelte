<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Command from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Command',
		component: Command.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-80 rounded-2xl border' }}>
	<Command.Input placeholder="ابحث عن إجراء…" /><Command.List><Command.Empty>لا توجد نتائج</Command.Empty><Command.Group heading="إجراءات"><Command.Item>حجز جديد</Command.Item><Command.Item>إضافة عميل</Command.Item></Command.Group></Command.List>
</Story>
