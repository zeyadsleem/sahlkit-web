<script module>
	import preview from '../../../../../.storybook/preview';
	import * as Carousel from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/Carousel',
		component: Carousel.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default" args={{ class: 'w-56 max-w-full' }}>
	<Carousel.Content><Carousel.Item><div class="grid h-40 place-items-center rounded-2xl bg-primary/10 text-xl font-bold">شريحة ١</div></Carousel.Item><Carousel.Item><div class="grid h-40 place-items-center rounded-2xl bg-gold/20 text-xl font-bold">شريحة ٢</div></Carousel.Item></Carousel.Content><Carousel.Previous /><Carousel.Next />
</Story>
