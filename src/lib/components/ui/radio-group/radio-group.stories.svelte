<script module>
	import preview from '../../../../../.storybook/preview';
	import * as RadioGroup from './index.ts';
	import { Label } from '../label/index.ts';
	const { Story } = preview.meta({
		title: 'UI/RadioGroup',
		component: RadioGroup.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ value: 'cash' }}>
	<div class="flex items-center gap-2"><RadioGroup.Item value="cash" id="pay-cash" /><Label for="pay-cash">نقدي</Label></div><div class="flex items-center gap-2"><RadioGroup.Item value="transfer" id="pay-transfer" /><Label for="pay-transfer">تحويل</Label></div>
</Story>

<Story name="Dark" args={{ value: 'cash', class: 'dark bg-background text-foreground' }}>
	<div class="flex items-center gap-2"><RadioGroup.Item value="cash" id="pay-cash" /><Label for="pay-cash">نقدي</Label></div><div class="flex items-center gap-2"><RadioGroup.Item value="transfer" id="pay-transfer" /><Label for="pay-transfer">تحويل</Label></div>
</Story>
