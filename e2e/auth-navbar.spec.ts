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
	await expect(page.locator('nav[aria-label="mobile"]')).toHaveCount(0);

	await page
		.getByRole('link', { name: /تسجيل الدخول|Log in/ })
		.first()
		.click();
	await page.locator('#email').fill(email);
	await page.locator('#password').fill(password);
	await page.getByRole('button', { name: /تسجيل الدخول|Log in/ }).click();
	await expect(page).toHaveURL(/\/admin/);
	// Signed-in navbar immediately, no reload.
	await expect(page.locator('nav[aria-label="mobile"]')).toBeVisible();
});
