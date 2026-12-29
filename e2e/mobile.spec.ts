import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Mobile acceptance (Zeyad, Huawei Y5): 320px + 360px projects, every page,
 * no horizontal overflow, 44px touch targets, tables as cards, bottom nav,
 * light/dark RTL screenshots, theme reveal origin = toggle button center.
 */
async function assertNoOverflow(page: Page) {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth
	);
	expect(overflow).toBe(false);
}

async function assertTouchTargets(page: Page) {
	const small = await page.evaluate(() => {
		const els = [...document.querySelectorAll<HTMLElement>('a, button, input, select')];
		return els
			.filter((el) => {
				const r = el.getBoundingClientRect();
				const style = getComputedStyle(el);
				if (r.width === 0 || r.height === 0 || style.visibility === 'hidden') return false;
				if (el.closest('[aria-hidden="true"]')) return false;
				// Checkbox/radio inside a >=44px label: the label is the target.
				const label = el.closest('label');
				if (label && label.getBoundingClientRect().height >= 43.5) return false;
				return r.height < 43.5;
			})
			.map(
				(el) =>
					`${el.tagName}:${el.textContent?.trim().slice(0, 30)}:${Math.round(el.getBoundingClientRect().height)}`
			);
	});
	expect(small).toEqual([]);
}

async function signupWithOrg(page: Page, tag: string) {
	const email = `e2e-${tag}-${Date.now()}@example.com`;
	const signup = await page.request.post('/api/auth/sign-up/email', {
		data: { name: 'zeyad', email, password: 'E2ePass123!x' }
	});
	expect(signup.status()).toBe(200);
	const org = await page.request.post('/api/rpc/org/create', {
		data: { json: { name: 'منظمة تجريبية' } }
	});
	expect(org.status()).toBe(200);
	return email;
}

test('public pages: no overflow, 44px targets, screenshots light/dark', async ({
	page
}, testInfo) => {
	const width = page.viewportSize()?.width ?? 360;
	for (const path of ['/', '/login', '/signup', '/forgot-password']) {
		await page.goto(path);
		await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
		await assertNoOverflow(page);
		await assertTouchTargets(page);
	}
	await page.goto('/');
	await page.screenshot({ path: `test-results/landing-${width}-light.png`, fullPage: true });
	await page.evaluate(() => localStorage.setItem('mode-watcher-mode', 'dark'));
	await page.reload();
	await page.waitForTimeout(400);
	await assertNoOverflow(page);
	await page.screenshot({ path: `test-results/landing-${width}-dark.png`, fullPage: true });
	const axe = await new AxeBuilder({ page }).analyze();
	expect(axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual(
		[]
	);
	expect(testInfo.project.name).toContain(String(width));
});

test('theme reveal origin is the toggle button center (mobile)', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await page.evaluate(() => document.fonts.ready);
	const toggle = page.getByRole('button', { name: /بدّل المظهر|Toggle theme/ });
	const box = await toggle.boundingBox();
	expect(box).not.toBeNull();
	await toggle.click();
	const origin = await page.evaluate(() => ({
		x: parseFloat(document.documentElement.style.getPropertyValue('--vt-x')),
		y: parseFloat(document.documentElement.style.getPropertyValue('--vt-y'))
	}));
	expect(Math.abs(origin.x - (box!.x + box!.width / 2))).toBeLessThanOrEqual(1);
	expect(Math.abs(origin.y - (box!.y + box!.height / 2))).toBeLessThanOrEqual(1);
});

test('app pages at mobile width: admin cards, account, notifications, invite', async ({ page }) => {
	const width = page.viewportSize()?.width ?? 360;
	await signupWithOrg(page, `mobile${width}`);
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/admin');
	await expect(page.getByRole('heading', { name: /لوحة الأدمن/ })).toBeVisible();
	// KPIs + chart render (TanStack Charts SVG present)
	await expect(page.locator('.ts-chart-host').first()).toBeVisible();
	await assertNoOverflow(page);
	await assertTouchTargets(page);
	await page.screenshot({ path: `test-results/admin-${width}-light.png`, fullPage: true });

	// Invite a member from the UI and copy-ready link appears.
	await page.locator('#invite-email').fill(`invitee-${Date.now()}@example.com`);
	await page.getByRole('button', { name: /إرسال الدعوة/ }).click();
	await expect(page.getByText(/\/invite\//)).toBeVisible();

	await page.goto('/account');
	await expect(page.getByRole('heading', { name: /الحساب والإعدادات/ })).toBeVisible();
	await assertNoOverflow(page);
	await assertTouchTargets(page);
	await page.screenshot({ path: `test-results/account-${width}-light.png`, fullPage: true });

	await page.goto('/notifications');
	await expect(page.getByRole('heading', { name: /الإشعارات/ })).toBeVisible();
	await assertNoOverflow(page);

	// Dark mode admin screenshot.
	await page.evaluate(() => localStorage.setItem('mode-watcher-mode', 'dark'));
	await page.goto('/admin');
	await page.waitForTimeout(400);
	await assertNoOverflow(page);
	await page.screenshot({ path: `test-results/admin-${width}-dark.png`, fullPage: true });

	// Bottom nav present on mobile with 4 targets.
	const bottomNav = page
		.getByRole('navigation', { name: /التنقل الرئيسي|Main navigation/ })
		.locator('a');
	await expect(bottomNav).toHaveCount(4);
	expect(errors).toEqual([]);
});

test('seo endpoints', async ({ request }) => {
	const sitemap = await request.get('/sitemap.xml');
	expect(sitemap.status()).toBe(200);
	expect(await sitemap.text()).toContain('<urlset');
	const robots = await request.get('/robots.txt');
	expect(robots.status()).toBe(200);
	expect(await robots.text()).toContain('Sitemap:');
});
