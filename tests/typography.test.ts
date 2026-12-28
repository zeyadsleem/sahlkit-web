/**
 * Typography floors only (2026-12-28 restructure): body >= 14px and
 * nothing below the 12px readability floor in the shipped defaults.
 * The exact type scale is each project's DESIGN.md decision, verified
 * by visual comparison against its Stitch screens — not template law.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';

const css = readFileSync('src/app.css', 'utf8');
const sizeOf = (name: string) =>
	Number(css.match(new RegExp(`@utility ${name} \\{[\\s\\S]*?font-size: (\\d+)px`))?.[1] ?? 0);

describe('typography floors', () => {
	it('body default is at least 14px, label at least 12px', () => {
		expect(sizeOf('type-body-md')).toBeGreaterThanOrEqual(14);
		expect(sizeOf('type-label-md')).toBeGreaterThanOrEqual(12);
	});

	it('Arabic leading stays generous in the defaults', () => {
		expect(css).toMatch(/--leading-arabic:\s*1\.[6-9]/);
	});
});
