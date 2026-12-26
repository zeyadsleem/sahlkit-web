/**
 * A plain raster import is transformed by vite-imagetools (vite.config.ts
 * defaultDirectives) into a picture object: AVIF/WebP/JPEG srcsets at capped
 * widths plus intrinsic w/h. See docs/assets.md. Imports with an explicit
 * query (`?url`, `?w=800&format=webp`) keep Vite/imagetools' own typing.
 *
 * This file replaces the `vite/client` ambient types (removed from
 * tsconfig/app.d.ts) because vite/client declares `*.png` etc. as `string`,
 * which would shadow the picture object above. The few vite/client
 * declarations this template actually uses are redeclared below.
 */
declare module '*?raw' {
	const content: string;
	export default content;
}
declare module '*?url' {
	const url: string;
	export default url;
}
declare module '*.svg' {
	const url: string;
	export default url;
}
declare module '*.css' {}
interface ImportMetaEnv {
	readonly [key: string]: string | boolean | undefined;
}
interface ImportMeta {
	readonly env: ImportMetaEnv;
	readonly hot?: unknown;
}
declare module '*.jpg' {
	const picture: import('#lib/components/ui/responsive-image/types.ts').ResponsivePicture;
	export default picture;
}
declare module '*.jpeg' {
	const picture: import('#lib/components/ui/responsive-image/types.ts').ResponsivePicture;
	export default picture;
}
declare module '*.png' {
	const picture: import('#lib/components/ui/responsive-image/types.ts').ResponsivePicture;
	export default picture;
}
declare module '*.webp' {
	const picture: import('#lib/components/ui/responsive-image/types.ts').ResponsivePicture;
	export default picture;
}
declare module '*.avif' {
	const picture: import('#lib/components/ui/responsive-image/types.ts').ResponsivePicture;
	export default picture;
}
