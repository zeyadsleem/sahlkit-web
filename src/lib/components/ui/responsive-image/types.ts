/** Shape returned by a plain raster import (vite-imagetools `as=picture`, see docs/assets.md). */
export interface ResponsivePicture {
	/** Key is format (`avif`, `webp`, `jpeg`), value is a srcset string. */
	sources: Record<string, string>;
	img: { src: string; w: number; h: number };
}
