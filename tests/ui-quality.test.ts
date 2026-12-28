/**
 * UI quality gate wiring (2026-12-28): measurable floors in
 * scripts/check-ui-quality.mjs must stay wired into package/CI/pre-push,
 * and the gate itself must pass on the template as shipped.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';

const read = (p: string) => readFileSync(p, 'utf8');

describe('ui quality gate', () => {
	it('check:ui passes with measured numbers', () => {
		const out = execFileSync('node', ['scripts/check-ui-quality.mjs'], { encoding: 'utf8' });
		expect(out).toContain('check:ui OK');
		expect(out).toContain('"displayLgMobilePx":32');
		expect(out).toContain('"bottomNavItems":4');
		expect(out).toContain('"landingH1":1');
	});

	it('is wired into package.json and pre-push (CI step in workflow file)', () => {
		expect(read('package.json')).toContain('"check:ui": "node scripts/check-ui-quality.mjs"');
		expect(read('lefthook.yml')).toContain('pnpm run check:ui');
	});

	it('docs carry the floors table and identity split', () => {
		const doc = read('docs/ui-quality.md');
		for (const t of ['32px', '44px', '≤4 items', 'identity.css', 'check:ui'])
			expect(doc).toContain(t);
	});
});
