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
	// Shared E2E database: other specs may have seeded items too, so assert
	// at least this org's 3 demo items, not an exact global count.
	const rows = page.locator('main ul.divide-y > li');
	await expect(rows.first()).toBeVisible();
	const initial = await rows.count();
	expect(initial).toBeGreaterThanOrEqual(3);

	const search = page.locator('input[placeholder]').last();
	await search.fill('Demo');
	await expect(rows.first()).toBeVisible();
	expect(await rows.count()).toBeGreaterThanOrEqual(1);
	expect(await rows.count()).toBeLessThan(initial);
	await search.fill('');
	// Parallel specs share the DB and may add rows meanwhile: restored means
	// at least the initial count, not an exact frozen number.
	await expect.poll(async () => rows.count()).toBeGreaterThanOrEqual(initial);
	expect(errors).toEqual([]);
});
