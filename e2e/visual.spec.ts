import { expect, test, type Page } from '@playwright/test';

/**
 * Visual regression (Steve Kinney lesson): a few stable public pages,
 * screenshot-compared against committed baselines next to this file
 * (e2e/visual.spec.ts-snapshots/). Determinism rules:
 * - animations disabled + caret hidden + maxDiffPixelRatio (config defaults,
 *   repeated here so the intent survives config edits)
 * - reduced motion emulated, fonts awaited, theme/locale pinned per case
 * - only public, data-independent pages (no dates, prices from DB, avatars)
 * Update baselines deliberately: pnpm run test:visual:update
 * Baselines are binary PNGs: a text-only GitHub connector cannot push them
 * (see docs/testing.md) — generate locally, push with real git.
 */
const SHOT = { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.01 } as const;

async function prepare(page: Page, theme: 'light' | 'dark', width: number, height: number) {
	await page.setViewportSize({ width, height });
	await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
	await page.addInitScript((mode) => localStorage.setItem('mode-watcher-mode', mode), theme);
}

async function settle(page: Page, path: string) {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
	await page.evaluate(() => document.fonts.ready);
	await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
	await expect(page.locator('h1')).toBeVisible();
}

test('visual: landing 360 light RTL', async ({ page }) => {
	await prepare(page, 'light', 360, 740);
	await settle(page, '/');
	await expect(page).toHaveScreenshot('landing-360-light.png', {
		...SHOT,
		fullPage: true,
		mask: [page.locator('canvas')]
	});
});

test('visual: landing 1280 light RTL', async ({ page }) => {
	await prepare(page, 'light', 1280, 800);
	await settle(page, '/');
	await expect(page).toHaveScreenshot('landing-1280-light.png', {
		...SHOT,
		fullPage: true,
		mask: [page.locator('canvas')]
	});
});

test('visual: landing 360 dark RTL', async ({ page }) => {
	await prepare(page, 'dark', 360, 740);
	await settle(page, '/');
	await expect(page.locator('html')).toHaveClass(/dark/);
	await expect(page).toHaveScreenshot('landing-360-dark.png', {
		...SHOT,
		fullPage: true,
		mask: [page.locator('canvas')]
	});
});

test('visual: login 360 light RTL', async ({ page }) => {
	await prepare(page, 'light', 360, 740);
	await settle(page, '/login');
	await expect(page).toHaveScreenshot('login-360-light.png', {
		...SHOT,
		fullPage: true,
		mask: [page.locator('canvas')]
	});
});
