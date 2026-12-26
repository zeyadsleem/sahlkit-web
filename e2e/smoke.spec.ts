import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('landing is RTL Arabic, no horizontal overflow at 360px, a11y clean', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
	await expect(page.locator('h1')).toBeVisible();
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth
	);
	expect(overflow).toBe(false);
	await page.screenshot({ path: 'test-results/landing-360-light.png' });
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.reload();
	await page.screenshot({ path: 'test-results/landing-360-dark.png' });
	const axe = await new AxeBuilder({ page }).analyze();
	expect(axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual(
		[]
	);
});

test('health endpoint', async ({ request }) => {
	const res = await request.get('/api/health');
	expect(res.status()).toBe(200);
	expect((await res.json()).ok).toBe(true);
});

test('CSP enforced subset on pages and API, strict target report-only', async ({
	page,
	request
}) => {
	const res = await page.goto('/');
	const enforced = res?.headers()['content-security-policy'] ?? '';
	expect(enforced).toContain("object-src 'none'");
	expect(enforced).toContain("frame-ancestors 'none'");
	expect(enforced).not.toContain('unsafe-inline');
	const reportOnly = res?.headers()['content-security-policy-report-only'] ?? '';
	expect(reportOnly).toContain("script-src 'self'");
	const api = await request.get('/api/health');
	expect(api.headers()['content-security-policy'] ?? '').toContain("object-src 'none'");
});
