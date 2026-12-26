<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { ResponsivePicture } from './types.ts';
	import type { HTMLImgAttributes } from 'svelte/elements';

	type Props = {
		/** Result of `import hero from './hero.jpg'` — AVIF/WebP/JPEG srcsets + intrinsic size. */
		picture: ResponsivePicture;
		alt: string;
		/** CSS sizes hint, e.g. `(min-width: 768px) 50vw, 100vw`. Defaults to `100vw`. */
		sizes?: string;
		/** Hero/LCP image: set `loading="eager"` + `fetchpriority="high"`. Default lazy. */
		priority?: boolean;
		class?: string;
	} & Omit<HTMLImgAttributes, 'src' | 'srcset' | 'sizes' | 'alt' | 'width' | 'height' | 'class'>;

	let {
		picture,
		alt,
		sizes = '100vw',
		priority = false,
		class: cls,
		loading,
		fetchpriority,
		...rest
	}: Props = $props();

	const MIME: Record<string, string> = {
		avif: 'image/avif',
		webp: 'image/webp',
		jpg: 'image/jpeg',
		jpeg: 'image/jpeg',
		png: 'image/png'
	};
	// AVIF first, then WebP, then the JPEG fallback source if present.
	const rank = (f: string) => (f === 'avif' ? 0 : f === 'webp' ? 1 : 2);
	const ordered = $derived(Object.entries(picture.sources).sort(([a], [b]) => rank(a) - rank(b)));
</script>

<picture>
	{#each ordered as [format, srcset] (format)}
		<source type={MIME[format] ?? `image/${format}`} {srcset} {sizes} />
	{/each}
	<img
		src={picture.img.src}
		width={picture.img.w}
		height={picture.img.h}
		{alt}
		{sizes}
		loading={loading ?? (priority ? 'eager' : 'lazy')}
		fetchpriority={fetchpriority ?? (priority ? 'high' : 'auto')}
		decoding="async"
		class={cn('h-auto max-w-full', cls)}
		{...rest}
	/>
</picture>
