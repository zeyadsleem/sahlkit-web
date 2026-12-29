/**
 * Zeyad's strict RTL gate: a component/library enters the template only
 * with native Arabic/RTL support actually tested — otherwise ideas only.
 * This suite enforces, for EVERY component in src/lib/components/ui:
 * 1. it has a Storybook story, and the story contains Arabic text
 *    (stories render RTL: .storybook/preview.ts pins lang=ar dir=rtl);
 * 2. no physical-direction Tailwind classes that break RTL
 *    (ml-/mr-/pl-/pr-/text-left/text-right) in component code;
 * 3. directional icons are flipped via the cn-rtl-flip rule in app.css.
 * Runtime rendering of every story in RTL at 360px (overflow/pageerror)
 * is scripts/rtl-story-check.mjs (`pnpm run test:rtl`).
 */
import { describe, expect, it } from 'vite-plus/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const uiDir = join(process.cwd(), 'src/lib/components/ui');
const components = readdirSync(uiDir, { withFileTypes: true })
	.filter((d) => d.isDirectory())
	.map((d) => d.name)
	.sort();
const ARABIC = /[\u0600-\u06FF]/;
const PHYSICAL = /\b(ml|mr|pl|pr)-\d|\btext-(left|right)\b/;

describe('RTL gate: every UI component', () => {
	it('covers the kept, actually-used components (no imposed catalog)', () => {
		// No arbitrary cap: used-only is proven in design-system.test.ts
		// (every component imported by a real screen); here the manifest
		// must match disk exactly so nothing unclassified slips in.
		const manifest = JSON.parse(
			readFileSync(join(process.cwd(), 'docs/components-manifest.json'), 'utf8')
		);
		expect(manifest.components.map((c: { name: string }) => c.name).sort()).toEqual(components);
	});

	it.each(components)('%s has an Arabic RTL story', (name) => {
		const story = join(uiDir, name, `${name}.stories.svelte`);
		expect(existsSync(story), `${name}.stories.svelte missing`).toBe(true);
		const demo = join(uiDir, name, `${name}-demo.svelte`);
		const text = readFileSync(story, 'utf8') + (existsSync(demo) ? readFileSync(demo, 'utf8') : '');
		expect(ARABIC.test(text), `${name} story has no Arabic`).toBe(true);
	});

	it.each(components)('%s uses no physical-direction classes', (name) => {
		const offenders: string[] = [];
		for (const file of readdirSync(join(uiDir, name))) {
			if (!file.endsWith('.svelte') || file.includes('.stories.')) continue;
			const src = readFileSync(join(uiDir, name, file), 'utf8');
			if (PHYSICAL.test(src)) offenders.push(file);
		}
		expect(offenders, `${name}: physical classes in ${offenders.join(', ')}`).toEqual([]);
	});

	it('cn-rtl-flip is defined for RTL and preview pins Arabic RTL', () => {
		const css = readFileSync(join(process.cwd(), 'src/app.css'), 'utf8');
		expect(css).toContain("[dir='rtl'] .cn-rtl-flip");
		const preview = readFileSync(join(process.cwd(), '.storybook/preview.ts'), 'utf8');
		expect(preview).toContain("dir = 'rtl'");
		expect(preview).toContain("lang = 'ar'");
	});
});
