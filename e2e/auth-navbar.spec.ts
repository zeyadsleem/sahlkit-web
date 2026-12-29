import { expect, test } from '@playwright/test';

// Regression: navbar kept the signed-out state after login (and vice versa)
// until a manual refresh, because client navigation did not rerun the
// layout server load that supplies data.user.
test('navbar updates on logout and login without refresh', async ({ page }) => {
	const email = `e2e-nav-${Date.now()}@example.com`;
	const password = 'E2ePass123!x';
	const signup = await page.request.post('/api/auth/sign-up/email', {
		data: { name: 'zeyad', email, password }
	});
	expect(signup.status()).toBe(200);
	const org = await page.request.post('/api/rpc/org/create', { data: { json: { name: 'zeyad' } } });
	expect(org.status()).toBe(200);

	await page.goto('/admin');
	await page.getByRole('button', { name: /خروج|Log out/ }).click();
	await expect(page).toHaveURL('/');
	// Signed-out navbar immediately, no reload.
	await expect(page.getByRole('link', { name: /تسجيل الدخول|Log in/ }).first()).toBeVisible();
	await expect(
		page.getByRole('navigation', { name: /التنقل الرئيسي|Main navigation/ })
	).toHaveCount(0);

	await page
		.getByRole('link', { name: /تسجيل الدخول|Log in/ })
		.first()
		.click();
	await page.locator('#email').fill(email);
	await page.locator('#password').fill(password);
	await page.getByRole('button', { name: /تسجيل الدخول|Log in/ }).click();
	await expect(page).toHaveURL(/\/admin/);
	// Signed-in navbar immediately, no reload.
	await expect(
		page.getByRole('navigation', { name: /التنقل الرئيسي|Main navigation/ })
	).toBeVisible();
});

// Regression (2026-12-26): Arabic mobile navbar wrapped to two rows.
// Header must stay one row with no overlap at the project viewport
// (320px and 360px projects), RTL and LTR.
test('header stays one row without overlap', async ({ page, context }) => {
	for (const locale of ['ar', 'en']) {
		await context.addCookies([
			{ name: 'PARAGLIDE_LOCALE', value: locale, url: 'http://localhost:4173' }
		]);
		await page.goto('/');
		await page.waitForSelector('header a, header button');
		await page.evaluate(() => document.fonts.ready);
		const boxes = await page.evaluate(() => {
			const header = document.querySelector('header')!;
			return [...header.querySelectorAll('a, button')]
				.filter((el) => (el as HTMLElement).offsetParent !== null)
				.map((el) => {
					const r = el.getBoundingClientRect();
					return { x: r.x, y: r.y, w: r.width, h: r.height };
				});
		});
		expect(boxes.length).toBeGreaterThanOrEqual(4);
		const tops = new Set(boxes.map((b) => Math.round(b.y)));
		expect(tops.size).toBe(1);
		const sorted = [...boxes].sort((a, b) => a.x - b.x);
		for (let i = 1; i < sorted.length; i++) {
			expect(sorted[i].x).toBeGreaterThanOrEqual(sorted[i - 1].x + sorted[i - 1].w - 0.5);
		}
	}
});
