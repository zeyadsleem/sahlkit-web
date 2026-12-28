#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it in CI
/**
 * UI quality gate (Zeyad, 2026-12-28 restructure): the template is an
 * engine, not a look. Design authority is each project's Stitch
 * DESIGN.md + exported code (docs/stitch-workflow.md). This gate enforces
 * ONLY universal floors: readable minimum type (>=12px, body >=14px),
 * tokens not raw colors in page code, RTL logical properties, one
 * search / bottom nav <=4 / text-only EN/عربي, touch >=44px, dark-token
 * parity. It does NOT lock font family, radius scale, exact type scale,
 * hero composition or section rhythm — those are DESIGN.md decisions,
 * verified by visual comparison against the Stitch screens.
 * Fails (exit 1) on any violation; always prints measured numbers.
 * Exceptions need `// ui-quality-allow: <reason>` on the same line.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const violations = [];
const metrics = {};
const fail = (rule, where, detail) => violations.push({ rule, where, detail });

function walk(dir, exts) {
	const out = [];
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, e.name);
		if (e.isDirectory()) out.push(...walk(p, exts));
		else if (exts.some((x) => e.name.endsWith(x)) && !e.name.includes('.stories.')) out.push(p);
	}
	return out;
}
const read = (p) => readFileSync(join(root, p), 'utf8');

// Page/feature/pattern code (registry primitives in ui/ are exempt: they
// are vendored and already gated by tests/design-system + rtl-components).
const pageFiles = [
	...walk(join(root, 'src/routes'), ['.svelte']),
	...walk(join(root, 'src/lib/features'), ['.svelte'])
];
metrics.pageFiles = pageFiles.length;

const RULES = [
	// Minimum readable size: nothing below the 12px label role, and no
	// arbitrary px sizes — semantic type-* roles only (docs/ui-quality.md).
	{
		rule: 'min-type-12px',
		re: /\btext-xs\b|\btext-\[(?:[0-9]|1[01])px\]/,
		msg: 'text below 12px label role'
	},
	// Identity is tokens: raw colors in page code bypass per-project identity.
	{
		rule: 'tokens-not-raw-color',
		re: /#[0-9a-fA-F]{6}\b|\b(?:rgb|hsl|oklch)\(/,
		msg: 'raw color; use identity tokens'
	},
	// RTL: logical properties only in page code.
	{
		rule: 'logical-properties',
		re: /\b(?:ml|mr|pl|pr)-[0-9]|\btext-(?:left|right)\b|\bborder-(?:l|r)(?:-|\b)|\brounded-(?:l|r)-/,
		msg: 'physical direction class; use ms/me/ps/pe/text-start/text-end'
	}
];
for (const file of pageFiles) {
	const rel = relative(root, file);
	readFileSync(file, 'utf8')
		.split('\n')
		.forEach((line, i) => {
			if (line.includes('ui-quality-allow:')) return;
			for (const { rule, re, msg } of RULES) if (re.test(line)) fail(rule, `${rel}:${i + 1}`, msg);
		});
}

// Chrome duplication: one search, bottom nav <= 4 items, text-only toggle.
const layout = read('src/routes/+layout.svelte');
metrics.globalSearch = (layout.match(/<GlobalSearch/g) ?? []).length;
if (metrics.globalSearch > 1)
	fail('one-search', '+layout.svelte', `${metrics.globalSearch} searches`);
const navBlock = layout.match(/items=\{\[([\s\S]*?)\]\}/)?.[1] ?? '';
metrics.bottomNavItems = (navBlock.match(/href:/g) ?? []).length;
if (metrics.bottomNavItems > 4)
	fail('bottom-nav-max-4', '+layout.svelte', `${metrics.bottomNavItems} > 4 items`);
if (/Languages|Globe/.test(layout))
	fail('no-language-icon', '+layout.svelte', 'language toggle is text-only EN/عربي');

// Touch floor: default button >=44px, bottom-nav targets >=56px.
const button = read('src/lib/components/ui/button/button-variants.ts');
if (!/default: 'min-h-11/.test(button))
	fail('touch-44', 'button-variants.ts', 'default button must be min-h-11 (44px)');
const bottomNav = read('src/lib/features/navigation/BottomNav.svelte');
if (!/min-h-14/.test(bottomNav))
	fail('touch-bottom-nav', 'BottomNav.svelte', 'bottom-nav target must be min-h-14 (56px)');

// Identity parity: every light token exists in dark (no half-themed project).
const identity = read('src/identity.css');
const tokens = (block) => new Set([...block.matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]));
const light = tokens(identity.split('.dark')[0]);
const dark = tokens(identity.split('.dark')[1] ?? '');
metrics.identityTokensLight = light.size;
metrics.identityTokensDark = dark.size;
for (const t of light)
	if (
		!dark.has(t) &&
		!t.startsWith('--identity-font') &&
		t !== '--radius' &&
		t !== '--identity-spacing'
	)
		fail('dark-token-parity', 'identity.css', `${t} missing in .dark`);

// Type floors in CSS defaults: body >=14px, label >=12px. Exact scale above
// the floors is the project DESIGN.md's decision, not template law.
const app = read('src/app.css');
const sizeOf = (name) =>
	Number(app.match(new RegExp(`@utility ${name} \\{[\\s\\S]*?font-size: (\\d+)px`))?.[1] ?? 0);
metrics.bodyMdPx = sizeOf('type-body-md');
metrics.labelMdPx = sizeOf('type-label-md');
if (metrics.bodyMdPx < 14) fail('body-floor', 'app.css', `body-md ${metrics.bodyMdPx}px < 14px`);
if (metrics.labelMdPx < 12)
	fail('label-floor', 'app.css', `label-md ${metrics.labelMdPx}px < 12px`);

console.log('UI quality metrics:', JSON.stringify(metrics));
if (violations.length) {
	console.error(`\ncheck:ui FAILED — ${violations.length} violation(s):`);
	for (const v of violations) console.error(`  [${v.rule}] ${v.where} — ${v.detail}`);
	process.exit(1);
}
console.log('check:ui OK — 0 violations (floors only, docs/ui-quality.md)');
