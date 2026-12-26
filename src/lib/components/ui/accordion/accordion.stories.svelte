<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Accordion from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Accordion',
		component: Accordion.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ type: 'single', class: 'w-80' }}>
	<Accordion.Item value="a"><Accordion.Trigger>إزاي أبدأ؟</Accordion.Trigger><Accordion.Content>سجّل منظمتك وفعّل الحجوزات من لوحة الأدمن.</Accordion.Content></Accordion.Item><Accordion.Item value="b"><Accordion.Trigger>هل فيه اشتراك شهري؟</Accordion.Trigger><Accordion.Content>لا، السعر شامل سنة كاملة.</Accordion.Content></Accordion.Item>
</Story>
