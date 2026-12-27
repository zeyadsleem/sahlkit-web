/**
 * Stitch design-system gate (2026-12-27): the translation layer between
 * DESIGN.md and code must stay complete — Cairo/Instrument fonts, one
 * radius scale, exact type scale, signature patterns with stories.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('Stitch design system', () => {
	it('loads Cairo 400/600/700/800 + Instrument Sans locally, nothing else', () => {
		const layout = read('src/routes/+layout.svelte');
		for (const w of [400, 600, 700, 800]) expect(layout).toContain(`@fontsource/cairo/${w}.css`);
		expect(layout).toContain('@fontsource/instrument-sans/');
		expect(layout).not.toMatch(/tajawal|ibm-plex|fontsource-variable/i);
		const pkg = read('package.json');
		expect(pkg).toContain('"@fontsource/cairo"');
		expect(pkg).toContain('"@fontsource/instrument-sans"');
		expect(pkg).not.toMatch(/tajawal|ibm-plex|fontsource-variable/);
	});

	it('one radius scale: sm6/DEFAULT10/md12/lg16/xl24, 2xl/3xl capped', () => {
		const app = read('src/app.css');
		expect(app).toContain('--radius-sm: max(0px, calc(var(--radius) - 4px))');
		expect(app).toContain('--radius-md: calc(var(--radius) + 2px)');
		expect(app).toContain('--radius-lg: calc(var(--radius) + 6px)');
		expect(app).toContain('--radius-xl: calc(var(--radius) + 14px)');
		expect(app).toContain('--radius-3xl: calc(var(--radius) + 14px)');
		expect(read('src/identity.css')).toMatch(/--radius:\s*0\.625rem/);
		// No component invents a second radius language.
		const ui = join(root, 'src/lib/components/ui');
		for (const dir of readdirSync(ui, { withFileTypes: true })) {
			if (!dir.isDirectory()) continue;
			for (const file of readdirSync(join(ui, dir.name))) {
				if (!/\.(svelte|ts)$/.test(file)) continue;
				const src = readFileSync(join(ui, dir.name, file), 'utf8');
				expect(src, `${dir.name}/${file}`).not.toMatch(/rounded-(2xl|3xl)\b/);
			}
		}
		expect(read('src/lib/components/ui/card/card.svelte')).toContain('rounded-lg');
		expect(read('src/lib/components/ui/button/button-variants.ts')).toContain('rounded-md');
		expect(read('src/lib/components/ui/input/input.svelte')).toContain('rounded-md');
		expect(read('src/lib/components/ui/dialog/dialog-content.svelte')).toContain('rounded-xl');
	});

	it('type scale utilities carry the exact Stitch sizes/line-heights', () => {
		const app = read('src/app.css');
		for (const token of [
			'type-display-lg',
			'font-size: 48px; line-height: 60px',
			'font-size: 32px; line-height: 42px',
			'type-headline-lg',
			'font-size: 34px; line-height: 44px',
			'type-title-md',
			'font-size: 16px; line-height: 24px; font-weight: 600',
			'type-body-lg',
			'font-size: 16px; line-height: 26px',
			'type-label-md',
			'font-size: 12px; line-height: 16px; font-weight: 600'
		])
			expect(app).toContain(token);
	});

	it('signature patterns exist with Arabic/English light/dark stories', () => {
		for (const name of ['ProductPanel', 'AppointmentCard', 'StatusChip', 'ChatBubble'])
			expect(existsSync(join(root, `src/lib/components/patterns/${name}.svelte`)), name).toBe(true);
		const stories = read('src/lib/components/patterns/patterns.stories.svelte');
		for (const story of [
			'ProductPanel Arabic Light',
			'ProductPanel Arabic Dark',
			'ProductPanel English Light',
			'ProductPanel English Dark',
			'AppointmentCard Arabic',
			'StatusChip Arabic',
			'ChatBubble Arabic'
		])
			expect(stories).toContain(story);
		expect(stories).toMatch(/[\u0600-\u06FF]/);
	});
});
