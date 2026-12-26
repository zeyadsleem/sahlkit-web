<script module>
	import preview from '../../../../../.storybook/preview';
	import Card from './card.svelte';

	const { Story } = preview.meta({ title: 'UI/Card', component: Card, tags: ['autodocs'] });
</script>

<Story name="Default">
	<div class="w-80 p-6">
		<h3 class="font-display text-lg font-bold">بطاقة</h3>
		<p class="text-sm text-muted-foreground">محتوى البطاقة بالعربية RTL.</p>
	</div>
</Story>
