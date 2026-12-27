import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
const css = readFileSync('src/app.css', 'utf8');
const admin = readFileSync('src/routes/admin/+page.svelte', 'utf8');
describe('typography scale', () => {
	it('defines semantic roles with capped display', () => {
		for (const t of ['--type-meta: 0.8125rem','--type-body-sm: 0.875rem','--type-page-title: clamp(1.375rem','--type-kpi: clamp(1.625rem','--leading-arabic: 1.8','--type-display: clamp(2.5rem, 6.5vw, 4.5rem)'])
			expect(css).toContain(t);
	});
	it('admin uses roles, no oversized jumps or tiny body copy', () => {
		expect(admin).toContain('admin-shell');
		expect(admin).toContain('type-page-title');
		expect(admin).toContain('type-kpi');
		expect(admin).not.toMatch(/text-(3xl|4xl|5xl)/);
		expect(admin).not.toContain('text-xs');
	});
});
