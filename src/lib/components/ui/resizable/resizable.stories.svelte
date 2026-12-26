<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Resizable from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Resizable',
		component: Resizable.PaneGroup,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ direction: 'horizontal', class: 'w-96 rounded-2xl border' }}>
	<Resizable.Pane defaultSize={50}><div class="grid h-40 place-items-center">يمين</div></Resizable.Pane><Resizable.Handle withHandle /><Resizable.Pane defaultSize={50}><div class="grid h-40 place-items-center">شمال</div></Resizable.Pane>
</Story>
