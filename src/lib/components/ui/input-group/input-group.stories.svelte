<script module>
	import preview from '../../../../../.storybook/preview';
	import * as InputGroup from './index.ts';
	import { Search } from '@lucide/svelte';
	const { Story } = preview.meta({
		title: 'UI/InputGroup',
		component: InputGroup.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-80' }}>
	<InputGroup.Addon><Search /></InputGroup.Addon><InputGroup.Input placeholder="ابحث عن عميل…" />
</Story>
