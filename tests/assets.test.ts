import { describe, expect, it } from 'vite-plus/test';
// Plain import, no directives: vite.config.ts defaultDirectives must turn the
// 1200x800 PNG fixture into AVIF/WebP/JPEG srcsets + intrinsic dimensions.
import picture from './fixtures/responsive-test.png';

describe('image pipeline (vite-imagetools defaultDirectives)', () => {
	it('emits avif + webp (+ jpg fallback) srcsets, never a data URI', () => {
		expect(Object.keys(picture.sources)).toEqual(expect.arrayContaining(['avif', 'webp', 'jpeg']));
		for (const srcset of Object.values(picture.sources)) {
			expect(srcset).not.toContain('data:image');
			expect(srcset).toContain('400w');
			expect(srcset).toContain('800w');
			expect(srcset).toContain('1200w');
			expect(srcset).not.toContain('1600w'); // capped at source width, no upscale
		}
		// Each format is a distinct transformed asset set (dev URLs are
		// /@imagetools/<hash>; build emits hashed .avif/.webp/.jpg files).
		expect(new Set(Object.values(picture.sources)).size).toBe(3);
	});

	it('exposes intrinsic width/height for CLS-free rendering', () => {
		expect(picture.img.w).toBe(1200);
		expect(picture.img.h).toBe(800);
		expect(picture.img.src).not.toContain('data:image');
	});
});
