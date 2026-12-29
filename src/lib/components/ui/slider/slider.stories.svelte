<script module>
	import preview from '../../../../../.storybook/preview';
	import Slider from './slider.svelte';
	const { Story } = preview.meta({ title: 'UI/Slider', component: Slider, tags: ['autodocs'] });
</script>

<div class="w-80">
	<Story name="Default" args={{ value: 40, 'aria-label': 'درجة اللون' }} />
	<Story name="Disabled" args={{ value: 70, disabled: true, 'aria-label': 'معطّل' }} />
</div>
