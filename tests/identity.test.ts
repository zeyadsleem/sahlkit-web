import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
// @ts-ignore plain .mjs module, no types
import {
	PRESETS,
	renderPresetCss,
	checkPreset,
	presetTokens
} from '../scripts/identity-presets.mjs';

const root = path.resolve(__dirname, '..');

describe('identity presets', () => {
	it('ships at least 6 distinct presets (not one Bootstrap look)', () => {
		const names = Object.keys(PRESETS);
		expect(names.length).toBeGreaterThanOrEqual(6);
		const hues = new Set(names.map((n) => (PRESETS as any)[n].hue));
		const radii = new Set(names.map((n) => (PRESETS as any)[n].radius));
		const spacings = new Set(names.map((n) => (PRESETS as any)[n].spacing));
		expect(hues.size).toBe(names.length);
		expect(radii.size).toBeGreaterThanOrEqual(6);
		expect(spacings.size).toBeGreaterThanOrEqual(4);
	});

	it('every preset passes WCAG AA contrast in light AND dark', () => {
		for (const name of Object.keys(PRESETS)) {
			expect(checkPreset(name), name).toEqual([]);
		}
	});

	it('every preset defines the full token set, RTL-safe (no physical props)', () => {
		const required = [
			'--primary',
			'--background',
			'--foreground',
			'--radius',
			'--identity-spacing',
			'--identity-font-sans',
			'--identity-font-display',
			'--identity-shadow-soft'
		];
		for (const name of Object.keys(PRESETS)) {
			const { light, dark } = presetTokens((PRESETS as any)[name]);
			for (const token of required) expect((light as any)[token], `${name} ${token}`).toBeTruthy();
			expect(dark['--primary']).toBeTruthy();
			const css = renderPresetCss(name);
			expect(css).not.toMatch(
				/margin-left|margin-right|padding-left|padding-right|text-align:\s*(left|right)/
			);
		}
	});

	it('generated preset files and src/identity.css are in sync', () => {
		const files = readdirSync(path.join(root, 'src/lib/theme/presets')).sort();
		expect(files).toEqual(
			Object.keys(PRESETS)
				.map((n) => `${n}.css`)
				.sort()
		);
		for (const name of Object.keys(PRESETS)) {
			const onDisk = readFileSync(path.join(root, `src/lib/theme/presets/${name}.css`), 'utf8');
			expect(onDisk).toBe(renderPresetCss(name));
		}
		const identity = readFileSync(path.join(root, 'src/identity.css'), 'utf8');
		const matches = Object.keys(PRESETS).filter((n) =>
			identity.startsWith(renderPresetCss(n).split('\n')[0])
		);
		expect(matches.length).toBe(1);
	});

	it('app.css maps identity tokens (spacing/font/shadow/radius) to Tailwind', () => {
		const app = readFileSync(path.join(root, 'src/app.css'), 'utf8');
		expect(app).toContain("@import './identity.css'");
		expect(app).toContain('--spacing: var(--identity-spacing)');
		expect(app).toContain('--font-sans: var(--identity-font-sans)');
		expect(app).toContain('--shadow-soft: var(--identity-shadow-soft)');
		expect(app).toContain('--radius-xl:');
		// Token values live in identity.css only — no hard-coded palette in app.css.
		expect(app).not.toMatch(/oklch\(/);
	});
});
