<script module>
	import preview from '../../../../../.storybook/preview';
	import { Typography } from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Typography',
		component: Typography,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-72 max-w-full' }}>
	<h1>عنوان رئيسي</h1><p>فقرة عربية لعرض أنماط النصوص.</p><h2>عنوان فرعي</h2><ul><li>عنصر أول</li><li>عنصر ثانٍ</li></ul><blockquote>اقتباس مهم</blockquote>
</Story>
