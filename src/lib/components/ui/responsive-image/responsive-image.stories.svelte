<script module>
	import preview from '../../../../../.storybook/preview';
	import ResponsiveImage from './responsive-image.svelte';

	const picture = {
		sources: { webp: '/favicon.svg 400w' },
		img: { src: '/favicon.svg', w: 400, h: 400 }
	};
	const { Story } = preview.meta({
		title: 'UI/ResponsiveImage',
		component: ResponsiveImage,
		tags: ['autodocs'],
		args: { picture, alt: 'شعار تجريبي', sizes: '400px' }
	});
</script>

<Story name="Default" />
