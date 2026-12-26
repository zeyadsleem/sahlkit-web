import { expect, test } from '@playwright/test';

// Regression: /admin rendered "500 Internal Error" in the browser while the
// server returned 200 — an $effect calling table.setGlobalFilter tracked the
// table atoms it wrote and looped (effect_update_depth_exceeded).
test('admin renders for an owner with an organization, search filters', async ({ page }) => {
	const email = `e2e-${Date.now()}@example.com`;
	const signup = await page.request.post('/api/auth/sign-up/email', {
		data: { name: 'zeyad', email, password: 'E2ePass123!x' }
	});
	expect(signup.status()).toBe(200);
	const org = await page.request.post('/api/rpc/org/create', { data: { json: { name: 'zeyad' } } });
	expect(org.status()).toBe(200);

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/admin');
	await expect(page.getByText('500')).toHaveCount(0);
	await expect(page.locator('main ul.divide-y > li')).toHaveCount(3); // mobile cards

	const search = page.locator('input[placeholder]').last();
	await search.fill('Demo');
	await expect(page.locator('main ul.divide-y > li')).toHaveCount(1);
	await search.fill('');
	await expect(page.locator('main ul.divide-y > li')).toHaveCount(3); // mobile cards
	expect(errors).toEqual([]);
});
