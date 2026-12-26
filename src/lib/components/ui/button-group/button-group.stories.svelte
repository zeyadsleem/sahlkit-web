<script module>
	import preview from '../../../../../.storybook/preview';
	import * as ButtonGroup from './index.ts';
	import { Button } from '../button/index.ts';
	const { Story } = preview.meta({
		title: 'UI/ButtonGroup',
		component: ButtonGroup.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Button variant="outline">اليوم</Button><Button variant="outline">الأسبوع</Button><Button variant="outline">الشهر</Button>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Button variant="outline">اليوم</Button><Button variant="outline">الأسبوع</Button><Button variant="outline">الشهر</Button>
</Story>
