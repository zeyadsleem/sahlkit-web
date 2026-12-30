import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Screen matrix (runs in the desktop-1280 project, drives its own
 * viewports): 320 / 360 / 1280 × RTL(ar) / LTR(en) × light / dark.
 * Every cell: correct dir+lang, no horizontal overflow, text-only
 * EN/عربي capsule (no icon), axe with zero critical/serious, and a
 * screenshot under test-results/screens/ for eyeballing.
 */
const WIDTHS = [
	{ width: 320, height: 640 },
	{ width: 360, height: 740 },
	{ width: 1280, height: 800 }
] as const;
const LOCALES = [
	{ locale: 'ar', dir: 'rtl' },
	{ locale: 'en', dir: 'ltr' }
] as const;
const THEMES = ['light', 'dark'] as const;

for (const { width, height } of WIDTHS) {
	for (const { locale, dir } of LOCALES) {
		for (const theme of THEMES) {
			test(`screens ${width}px ${dir} ${theme}: no overflow, capsule, axe clean`, async ({
				page,
				context
			}) => {
				await context.addCookies([
					{ name: 'PARAGLIDE_LOCALE', value: locale, url: 'http://localhost:4173' }
				]);
				await page.addInitScript((mode) => {
					localStorage.setItem('mode-watcher-mode', mode);
				}, theme);
				await page.emulateMedia({ colorScheme: theme });
				await page.setViewportSize({ width, height });

				await page.goto('/');
				await page.evaluate(() => document.fonts.ready);
				await expect(page.locator('html')).toHaveAttribute('dir', dir);
				await expect(page.locator('html')).toHaveAttribute('lang', locale);
				if (theme === 'dark') {
					await expect(page.locator('html')).toHaveClass(/dark/);
				}
				await expect(page.locator('h1')).toBeVisible();

				// Measurable UI floors (docs/ui-quality.md): computed styles,
				// not class names — body >=14px, exactly one h1, primary
				// CTA >=44px tall. Heading size is the project DESIGN.md's
				// decision, checked by visual comparison, not a template floor.
				const measured = await page.evaluate(() => {
					const h1 = document.querySelector('h1')!;
					const cta = document.querySelector<HTMLElement>(
						'main a[href="/signup"], main a[href="/admin"]'
					);
					return {
						h1Count: document.querySelectorAll('h1').length,
						h1Px: parseFloat(getComputedStyle(h1).fontSize),
						bodyPx: parseFloat(getComputedStyle(document.body).fontSize),
						ctaH: cta ? cta.getBoundingClientRect().height : 0
					};
				});
				expect(measured.h1Count).toBe(1);
				expect(measured.bodyPx).toBeGreaterThanOrEqual(14);
				if (measured.ctaH > 0) expect(measured.ctaH).toBeGreaterThanOrEqual(43.5);

				// Text-only language capsule: EN / عربي, never an icon.
				const capsule = page.getByRole('button', { name: /EN \/ عربي/ });
				await expect(capsule).toBeVisible();
				await expect(capsule).toContainText('EN');
				await expect(capsule).toContainText('عربي');
				expect(await capsule.locator('svg').count()).toBe(0);

				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth > document.documentElement.clientWidth
				);
				expect(overflow, `horizontal overflow at ${width}px ${dir} ${theme}`).toBe(false);

				// Axe must judge the settled UI: entrance fade-up (opacity < 1
				// mid-animation) dilutes computed contrast and flakes the gate
				// (CI #68: primary button flagged at 320/360 light only).
				// Wait out finite animations; infinite decorative ones excluded.
				await page.evaluate(async () => {
					const finite = document
						.getAnimations()
						.filter((a) => a.effect?.getTiming().iterations !== Infinity);
					await Promise.race([
						Promise.all(finite.map((a) => a.finished.catch(() => undefined))),
						new Promise((r) => setTimeout(r, 3000))
					]);
				});
				const axe = await new AxeBuilder({ page }).analyze();
				const serious = axe.violations.filter(
					(v) => v.impact === 'critical' || v.impact === 'serious'
				);
				expect(
					serious,
					`axe critical/serious at ${width}px ${dir} ${theme}: ${serious
						.map((v) => `${v.id} (${v.nodes.map((n) => n.target.join(' ')).join('; ')})`)
						.join(' | ')}`
				).toEqual([]);

				await page.screenshot({
					path: `test-results/screens/landing-${width}-${dir}-${theme}.png`,
					fullPage: true
				});

				// Login page in the same cell: overflow + dir only (axe above).
				await page.goto('/login');
				await page.evaluate(() => document.fonts.ready);
				await expect(page.locator('html')).toHaveAttribute('dir', dir);
				const loginOverflow = await page.evaluate(
					() => document.documentElement.scrollWidth > document.documentElement.clientWidth
				);
				expect(loginOverflow, `login overflow at ${width}px ${dir} ${theme}`).toBe(false);
			});
		}
	}
}
