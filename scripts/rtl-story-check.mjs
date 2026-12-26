#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it
/**
 * Runtime RTL gate: render EVERY Storybook story (storybook-static build)
 * in Chromium at 360px and assert dir=rtl, no horizontal overflow, and no
 * page errors. This is the "actually tested" half of Zeyad's RTL rule;
 * tests/rtl-components.test.ts is the static half.
 * Usage: pnpm run storybook:build && pnpm run test:rtl
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from '@playwright/test';

const root = new URL('..', import.meta.url).pathname;
const staticDir = join(root, 'storybook-static');
if (!existsSync(join(staticDir, 'index.json'))) {
	console.error(
		'rtl-story-check: storybook-static/index.json missing — run pnpm run storybook:build first.'
	);
	process.exit(1);
}
const index = JSON.parse(readFileSync(join(staticDir, 'index.json'), 'utf8'));
const stories = Object.values(index.entries ?? index.stories ?? {}).filter(
	(e) => e.type === 'story' || e.type === undefined
);

const MIME = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.woff2': 'font/woff2'
};
const server = createServer((req, res) => {
	const path = join(staticDir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
	const file = existsSync(path) && statSync(path).isFile() ? path : join(staticDir, 'index.html');
	if (!existsSync(file)) {
		res.writeHead(404);
		res.end('not found');
		return;
	}
	res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
	res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
const failures = [];
for (const story of stories) {
	const errors = [];
	const onError = (e) => errors.push(e.message);
	page.on('pageerror', onError);
	try {
		await page.goto(`http://localhost:${port}/iframe.html?id=${story.id}&viewMode=story`, {
			waitUntil: 'networkidle',
			timeout: 30_000
		});
		await page.waitForTimeout(150);
		const result = await page.evaluate(() => ({
			dir: document.documentElement.dir,
			lang: document.documentElement.lang,
			overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
		}));
		if (result.dir !== 'rtl' || result.overflow || errors.length) {
			failures.push({ id: story.id, ...result, errors: errors.slice(0, 2) });
		}
	} catch (e) {
		failures.push({ id: story.id, error: String(e).slice(0, 200) });
	}
	page.off('pageerror', onError);
}
await browser.close();
server.close();

console.log(
	`rtl-story-check: ${stories.length - failures.length}/${stories.length} stories OK (360px RTL)`
);
for (const f of failures) console.log('FAIL', JSON.stringify(f));
process.exit(failures.length ? 1 : 0);
