<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Message from './index.ts';
	import * as AvatarModule from '../avatar/index.ts';
	const { Avatar } = AvatarModule;
	import * as BubbleModule from '../bubble/index.ts';
	const { Bubble } = BubbleModule;
	const { Story } = preview.meta({
		title: 'UI/Message',
		component: Message.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<Message.Avatar><AvatarModule.Root><AvatarModule.Fallback>ز</AvatarModule.Fallback></AvatarModule.Root></Message.Avatar><Message.Content><BubbleModule.Root><BubbleModule.Content>تمام، هستناك الساعة ٥</BubbleModule.Content></BubbleModule.Root></Message.Content>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<Message.Avatar><AvatarModule.Root><AvatarModule.Fallback>ز</AvatarModule.Fallback></AvatarModule.Root></Message.Avatar><Message.Content><BubbleModule.Root><BubbleModule.Content>تمام، هستناك الساعة ٥</BubbleModule.Content></BubbleModule.Root></Message.Content>
</Story>
