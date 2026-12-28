import { expect, test, type Page } from '@playwright/test';

/**
 * Geometry gate (Zeyad, 2026-12-28): measurable UI floors from the
 * web_design_guidelines skill — bounding boxes, not impressions.
 * Fails on: page overflow, interactive element outside viewport x,
 * touch target <44px, field icon outside its input border, clipped
 * text, overlap inside header/dialogs, badge outside its button, and
 * search/notifications that do not open, focus, close, or stay inside
 * the viewport. Runs once (desktop-1280 project) driving its own
 * 320/360/1280 × ar/en × light/dark matrix over every route.
 */
const ROUTES = [
	'/',
	'/login',
	'/signup',
	'/forgot-password',
	'/reset-password',
	'/identity',
	'/examples',
	'/admin',
	'/account',
	'/notifications',
	'/onboarding',
	'/invite/bad-token',
	'/t/demo'
] as const;

type Issue = { kind: string; el: string; detail: string };

async function collectGeometry(page: Page): Promise<Issue[]> {
	return page.evaluate(() => {
		const vw = document.documentElement.clientWidth;
		const issues: { kind: string; el: string; detail: string }[] = [];
		const visible = (el: Element) => {
			const r = el.getBoundingClientRect();
			const s = getComputedStyle(el);
			return (
				r.width > 0 &&
				r.height > 0 &&
				s.visibility !== 'hidden' &&
				s.display !== 'none' &&
				!el.closest('[aria-hidden="true"]')
			);
		};
		const name = (el: Element) =>
			`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}:${(
				el.getAttribute('aria-label') ||
				el.textContent ||
				(el as HTMLInputElement).placeholder ||
				''
			)
				.trim()
				.replace(/\s+/g, ' ')
				.slice(0, 40)}`;
		if (document.documentElement.scrollWidth > vw + 1)
			issues.push({
				kind: 'page-overflow',
				el: 'html',
				detail: `${document.documentElement.scrollWidth}>${vw}`
			});

		const interactive = [
			...document.querySelectorAll('a,button,input,select,textarea,[role="button"]')
		].filter(visible);
		for (const el of interactive) {
			const r = el.getBoundingClientRect();
			if (r.left < -1 || r.right > vw + 1)
				issues.push({
					kind: 'outside-viewport-x',
					el: name(el),
					detail: `${Math.round(r.left)}..${Math.round(r.right)} vw=${vw}`
				});
			const type = (el as HTMLInputElement).type;
			const label = el.closest('label');
			const labelOk = label !== null && label.getBoundingClientRect().height >= 43.5;
			if (
				(r.height < 43.5 || r.width < 43.5) &&
				!labelOk &&
				!['checkbox', 'radio', 'range', 'color', 'hidden'].includes(type)
			)
				issues.push({
					kind: 'small-target',
					el: name(el),
					detail: `${Math.round(r.width)}x${Math.round(r.height)}`
				});
		}

		// Overlap only where it is never legitimate: header chrome and
		// open dialogs. Fixed bottom nav / assistant over scrolling page
		// content is by design (page has bottom padding).
		for (const scope of document.querySelectorAll('header, [role="dialog"]')) {
			const els = [
				...scope.querySelectorAll('a,button,input,select,textarea,[role="button"]')
			].filter(visible);
			for (let i = 0; i < els.length; i++)
				for (let j = i + 1; j < els.length; j++) {
					const a = els[i],
						b = els[j];
					if (a.contains(b) || b.contains(a)) continue;
					const ra = a.getBoundingClientRect(),
						rb = b.getBoundingClientRect();
					const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
					const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
					if (ox > 4 && oy > 4)
						issues.push({
							kind: 'overlap',
							el: `${name(a)} <> ${name(b)}`,
							detail: `${Math.round(ox)}x${Math.round(oy)}`
						});
				}
		}

		// Field icon must sit inside the input border.
		for (const input of document.querySelectorAll('input')) {
			if (!visible(input) || !input.parentElement) continue;
			const ir = input.getBoundingClientRect();
			const icons = [
				...input.parentElement.querySelectorAll(
					':scope > svg, :scope > [data-slot="input-group-icon"] svg'
				)
			].filter(visible);
			// InputGroup: icon wrapper is a sibling of the input.
			const group = input.closest('[data-slot="input-group"]');
			if (group)
				icons.push(
					...[...group.querySelectorAll('[data-slot="input-group-icon"] svg')].filter(visible)
				);
			for (const svg of new Set(icons)) {
				const sr = svg.getBoundingClientRect();
				if (
					sr.left < ir.left - 1 ||
					sr.right > ir.right + 1 ||
					sr.top < ir.top - 1 ||
					sr.bottom > ir.bottom + 1
				)
					issues.push({
						kind: 'icon-outside-field',
						el: name(input),
						detail: `icon ${Math.round(sr.left)}..${Math.round(sr.right)} input ${Math.round(ir.left)}..${Math.round(ir.right)}`
					});
			}
		}

		// Badge must stay inside its button.
		for (const badge of document.querySelectorAll('button > span[class*="absolute"]')) {
			if (!visible(badge)) continue;
			const br = badge.getBoundingClientRect();
			const pr = badge.parentElement!.getBoundingClientRect();
			if (
				br.left < pr.left - 1 ||
				br.right > pr.right + 1 ||
				br.top < pr.top - 1 ||
				br.bottom > pr.bottom + 1
			)
				issues.push({
					kind: 'badge-outside-button',
					el: name(badge.parentElement!),
					detail: `badge ${Math.round(br.left)},${Math.round(br.top)}..${Math.round(br.right)},${Math.round(br.bottom)} button ${Math.round(pr.left)},${Math.round(pr.top)}..${Math.round(pr.right)},${Math.round(pr.bottom)}`
				});
		}

		for (const el of document.querySelectorAll('h1,h2,h3,p,span,td,th,li,a,button,label')) {
			if (!visible(el) || el.children.length > 2) continue;
			const s = getComputedStyle(el);
			if (s.textOverflow === 'ellipsis' || s.overflow === 'hidden' || s.overflowX === 'hidden')
				continue;
			if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
				issues.push({
					kind: 'clipped-text',
					el: name(el),
					detail: `${el.scrollWidth}>${el.clientWidth}`
				});
		}
		return issues;
	});
}

async function signupWithOrg(page: Page) {
	const email = `e2e-geo-${Date.now()}@example.com`;
	const signup = await page.request.post('/api/auth/sign-up/email', {
		data: { name: 'zeyad', email, password: 'E2ePass123!x' }
	});
	expect(signup.status()).toBe(200);
	const org = await page.request.post('/api/rpc/org/create', {
		data: { json: { name: 'منظمة هندسة' } }
	});
	expect(org.status()).toBe(200);
}

test('geometry matrix: every route, 320/360/1280, ar/en, light/dark', async ({ page, context }) => {
	test.setTimeout(300_000);
	await signupWithOrg(page);
	const failures: string[] = [];
	for (const width of [320, 360, 1280]) {
		for (const locale of ['ar', 'en']) {
			for (const theme of ['light', 'dark'] as const) {
				await context.addCookies([
					{ name: 'PARAGLIDE_LOCALE', value: locale, url: 'http://localhost:4173' }
				]);
				await page.setViewportSize({ width, height: width === 1280 ? 800 : 740 });
				await page.emulateMedia({ colorScheme: theme });
				for (const route of ROUTES) {
					await page.goto(route, { waitUntil: 'domcontentloaded' });
					await page.evaluate((mode) => localStorage.setItem('mode-watcher-mode', mode), theme);
					await page.waitForTimeout(350);
					const issues = await collectGeometry(page);
					for (const i of issues)
						failures.push(`${width} ${locale} ${theme} ${route} [${i.kind}] ${i.el} ${i.detail}`);
				}
			}
		}
	}
	expect(failures, failures.slice(0, 40).join('\n')).toEqual([]);
});

test('search and notifications open, focus, stay in viewport, close', async ({ page, context }) => {
	await signupWithOrg(page);
	await context.addCookies([
		{ name: 'PARAGLIDE_LOCALE', value: 'ar', url: 'http://localhost:4173' }
	]);
	await page.setViewportSize({ width: 360, height: 740 });
	await page.goto('/admin');
	await page.waitForTimeout(800);

	// Search: opens, field focused, icon inside border, results, Escape.
	await page.locator('header button[aria-label="ابحث…"]').click();
	const searchDialog = page.locator('[role="dialog"]');
	await expect(searchDialog).toBeVisible();
	const field = searchDialog.locator('input');
	await expect(field).toBeFocused();
	expect(await collectGeometry(page)).toEqual([]);
	await field.fill('Demo');
	await expect(searchDialog.getByText(/Demo item/)).toBeVisible({ timeout: 10_000 });
	await page.keyboard.press('Escape');
	await expect(searchDialog).toHaveCount(0);
	// Ctrl+K reopens, Escape closes again.
	await page.keyboard.press('Control+k');
	await expect(page.locator('[role="dialog"]')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('[role="dialog"]')).toHaveCount(0);

	// Notifications: opens inside viewport, Escape and outside click close.
	const bell = page.locator('header button[aria-label="الإشعارات"]');
	await bell.click();
	const bellDialog = page.locator('[role="dialog"]');
	await expect(bellDialog).toBeVisible();
	const box = await bellDialog.boundingBox();
	expect(box).not.toBeNull();
	expect(box!.x).toBeGreaterThanOrEqual(0);
	expect(box!.x + box!.width).toBeLessThanOrEqual(361);
	expect(await collectGeometry(page)).toEqual([]);
	await page.keyboard.press('Escape');
	await expect(bellDialog).toHaveCount(0);
	await bell.click();
	await expect(page.locator('[role="dialog"]')).toBeVisible();
	await page.mouse.click(180, 600);
	await expect(page.locator('[role="dialog"]')).toHaveCount(0);
});

test('geometry gate catches artificial defects', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await page.goto('/login');
	await page.evaluate(() => {
		const host = document.createElement('div');
		host.innerHTML = `
			<div style="display:flex;gap:8px;align-items:center">
				<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>
				<input aria-label="artificial" style="width:200px;height:44px;border:1px solid #000" />
			</div>
			<button style="width:24px;height:24px">x</button>
			<button style="position:relative;width:44px;height:44px">b
				<span class="absolute" style="position:absolute;top:-8px;right:-8px;width:20px;height:20px">3</span>
			</button>
			<button style="position:absolute;left:340px;top:200px;width:80px;height:44px">wide</button>`;
		document.body.append(host);
	});
	const issues = await collectGeometry(page);
	const kinds = new Set(issues.map((i) => i.kind));
	expect(kinds.has('icon-outside-field')).toBe(true);
	expect(kinds.has('small-target')).toBe(true);
	expect(kinds.has('badge-outside-button')).toBe(true);
	expect(kinds.has('outside-viewport-x')).toBe(true);
});
