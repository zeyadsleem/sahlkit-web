<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Textarea from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Textarea',
		component: Textarea.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ placeholder: 'اكتب ملحوظة…', class: 'w-80' }}>
	
</Story>
