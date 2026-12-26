<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Attachment from './index.ts';
	import { FileText } from '@lucide/svelte';
	const { Story } = preview.meta({
		title: 'UI/Attachment',
		component: Attachment.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Attachment.Media><FileText /></Attachment.Media><Attachment.Content><Attachment.Title>عقد.pdf</Attachment.Title><Attachment.Description>٢٫٤ ميجا · تم الرفع</Attachment.Description></Attachment.Content>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Attachment.Media><FileText /></Attachment.Media><Attachment.Content><Attachment.Title>عقد.pdf</Attachment.Title><Attachment.Description>٢٫٤ ميجا · تم الرفع</Attachment.Description></Attachment.Content>
</Story>
