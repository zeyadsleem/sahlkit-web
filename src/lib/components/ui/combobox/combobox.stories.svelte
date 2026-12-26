<script module>
	import preview from '../../../../../.storybook/preview';
	import { Combobox } from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Combobox',
		component: Combobox,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ options: [{ value: 'booking', label: 'حجز' }, { value: 'consult', label: 'استشارة' }, { value: 'follow', label: 'متابعة' }] }}>
	
</Story>

<Story name="Dark" args={{ options: [{ value: 'booking', label: 'حجز' }, { value: 'consult', label: 'استشارة' }, { value: 'follow', label: 'متابعة' }], class: 'dark bg-background text-foreground' }}>
	
</Story>
