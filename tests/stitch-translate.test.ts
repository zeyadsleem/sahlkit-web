/**
 * Stitch translator gate (2026-12-28 restructure): a project DESIGN.md
 * becomes identity tokens whole — colors light+dark, fonts, type scale,
 * radius, spacing — and anything unrecognized is named in the report,
 * never silently dropped. The fixture identity (Tajawal, 4px radius,
 * indigo) deliberately differs from template defaults to prove there is
 * no font/radius/type lock left in the template.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { translateDesignMd } from '../scripts/stitch-translate.mjs';

const fixture = readFileSync('tests/fixtures/stitch/DESIGN.md', 'utf8');

describe('stitch-translate', () => {
	const { css, report } = translateDesignMd(fixture, 'tests/fixtures/stitch/DESIGN.md');

	it('maps semantic colors for light and dark', () => {
		expect(css).toContain('--primary: #4338CA;');
		expect(css).toContain('--background: #EEF2FF;');
		expect(css).toContain('--destructive: #B91C1C;');
		expect(css).toContain('.dark {');
		expect(css).toContain('--primary: #A5B4FC;');
		expect(css).toContain('--background: #0F0D2E;');
	});

	it('keeps unmapped Stitch colors as their own tokens (nothing lost)', () => {
		expect(css).toContain('--stitch-brand-ink: #1E1B4B;');
		expect(css).toContain('--success: #15803D;');
	});

	it('follows the project font/radius/type scale, not template defaults', () => {
		expect(css).toContain("--identity-font-sans: 'Tajawal'");
		expect(css).toContain("--identity-font-display: 'Tajawal'");
		expect(css).toContain('--radius: 0.25rem;');
		expect(css).toContain('--type-display-lg-size: 56px;');
		expect(css).toContain('--type-body-md-size: 15px;');
		expect(css).toContain('--stitch-spacing-section-lg: 96px;');
		expect(css).not.toContain('Cairo');
	});

	it('reports counts, font packages to install, and unrecognized items', () => {
		expect(report.counts.colorsLight).toBe(12);
		expect(report.counts.colorsDark).toBe(12);
		expect(report.counts.typographyRoles).toBe(4);
		expect(report.fonts).toContainEqual({ family: 'Tajawal', install: '@fontsource/tajawal' });
		expect(report.unrecognized.join(' ')).toContain('Mystery Section');
	});

	it('translates the real Stitch export kept as reference', () => {
		const real = readFileSync('docs/design/stitch-export/DESIGN.md', 'utf8');
		const out = translateDesignMd(real, 'docs/design/stitch-export/DESIGN.md');
		expect(out.report.counts.colorsLight).toBeGreaterThan(20);
		expect(out.report.counts.colorsDark).toBeGreaterThan(20);
		expect(out.css).toContain('--primary:');
		expect(out.css).toContain('.dark {');
	});
});
