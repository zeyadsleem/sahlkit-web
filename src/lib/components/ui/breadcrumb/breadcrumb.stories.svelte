<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Breadcrumb from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Breadcrumb',
		component: Breadcrumb.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Breadcrumb.List><Breadcrumb.Item><Breadcrumb.Link href="/">الرئيسية</Breadcrumb.Link></Breadcrumb.Item><Breadcrumb.Separator /><Breadcrumb.Item><Breadcrumb.Page>الحجوزات</Breadcrumb.Page></Breadcrumb.Item></Breadcrumb.List>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Breadcrumb.List><Breadcrumb.Item><Breadcrumb.Link href="/">الرئيسية</Breadcrumb.Link></Breadcrumb.Item><Breadcrumb.Separator /><Breadcrumb.Item><Breadcrumb.Page>الحجوزات</Breadcrumb.Page></Breadcrumb.Item></Breadcrumb.List>
</Story>
