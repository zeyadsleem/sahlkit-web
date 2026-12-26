<script module>
	import preview from '../../../../../.storybook/preview';
	import * as CodeBlock from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/CodeBlock',
		component: CodeBlock.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-72 max-w-full' }}>
	<CodeBlock.Header><CodeBlock.Title>مثال</CodeBlock.Title></CodeBlock.Header><CodeBlock.Content><pre class="p-4" dir="ltr">pnpm run test</pre></CodeBlock.Content>
</Story>
