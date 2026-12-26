<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Trace from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Trace',
		component: Trace.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-80' }}>
	<Trace.Line><Trace.Icon /><Trace.Title>قراءة الملفات</Trace.Title></Trace.Line><Trace.Line><Trace.Icon /><Trace.Title>تشغيل الاختبارات</Trace.Title></Trace.Line>
</Story>
