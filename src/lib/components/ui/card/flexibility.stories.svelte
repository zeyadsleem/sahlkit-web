<script module>
	import preview from '../../../../../.storybook/preview';
	import Button from '../button/button.svelte';
	const { Story } = preview.meta({ title: 'Design System/Flexibility', tags: ['autodocs'] });
</script>

<!-- Stitch flexibility + Kinney: one story proves tokens, density,
     surfaces and type scale together; use toolbar Dir/Theme/Density/Radius. -->
<Story name="Canvas and surfaces">
	<div class="canvas section-y">
		<h2 class="display-xl">مساحة للإبداع، مش قالب مقيد</h2>
		<div class="mt-8 grid gap-4 sm:grid-cols-3">
			<div class="surface-flat p-5">Flat surface</div>
			<div class="surface-raised p-5">Raised surface</div>
			<div class="glass rounded-[var(--radius)] p-5">Glass surface</div>
		</div>
		<div class="density-compact mt-6 flex gap-3"><Button>احجز الآن</Button><Button variant="outline">EN / عربي</Button></div>
	</div>
</Story>
