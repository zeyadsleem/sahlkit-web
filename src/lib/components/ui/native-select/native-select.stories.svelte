<script module>
	import preview from '../../../../../.storybook/preview';
	import * as NativeSelect from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/NativeSelect',
		component: NativeSelect.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ 'aria-label': 'الدور', class: 'w-64' }}>
	<NativeSelect.Option value="owner">مالك</NativeSelect.Option><NativeSelect.Option value="member">عضو</NativeSelect.Option><NativeSelect.Option value="viewer">مشاهد</NativeSelect.Option>
</Story>
