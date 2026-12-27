import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
const css = readFileSync('src/app.css', 'utf8');
const adminPath = existsSync('src/routes/admin/+page.svelte') ? 'src/routes/admin/+page.svelte' : 'src/routes/dashboard/+page.svelte';
const admin = readFileSync(adminPath, 'utf8');
describe('typography scale', () => {
	it('one scale: semantic aliases resolve to Stitch steps, no type-body-sm2', () => {
		for (const t of [
			'@utility type-body-sm { font-size: 14px; line-height: 22px',
			'@utility type-page-title { font-size: 24px; line-height: 34px',
			'@utility type-kpi { font-size: 28px; line-height: 36px',
			'--leading-arabic: 1.8',
			'--type-display: clamp(2.5rem, 6.5vw, 4.5rem)'
		])
			expect(css).toContain(t);
		expect(css).not.toContain('type-body-sm2');
	});
	it('admin uses roles, no oversized jumps or tiny body copy', () => {
		expect(admin).toContain('admin-shell');
		expect(admin).toContain('type-page-title');
		expect(admin).toContain('type-kpi');
		expect(admin).not.toMatch(/text-(3xl|4xl|5xl)/);
		expect(admin).not.toContain('text-xs');
	});
});
