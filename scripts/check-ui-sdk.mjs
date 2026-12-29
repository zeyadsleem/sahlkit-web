#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it in CI
/**
 * UI SDK behavior gate (Zeyad, 2026-12-29): the template takes the idea,
 * look and identity from PRD + Stitch DESIGN.md/screens/exported code, and
 * implements behavior/interaction/accessibility with UI SDK primitives
 * whenever UI SDK provides an equivalent. Wrappers in
 * src/lib/components/ui translate DESIGN.md tokens onto UI SDK parts.
 * Exported Stitch HTML behavior is never hand-copied.
 *
 * Presentational components with no UI SDK behavioral equivalent stay
 * light token wrappers (documented in docs/design-system.md):
 * alert (dismiss uses Button), badge, card, skeleton, responsive-image.
 * Toast is svelte-sonner (maintained library, not hand-rolled); tables,
 * charts and virtualization are TanStack. Everything else interactive
 * must go through a UI SDK wrapper — no exceptions list to widen.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const violations = [];
const fail = (rule, where, detail) => violations.push({ rule, where, detail });

function walk(dir, exts) {
	const out = [];
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, e.name);
		if (e.isDirectory()) out.push(...walk(p, exts));
		else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
	}
	return out;
}

const uiDir = join(root, 'src/lib/components/ui');
const uiDirs = readdirSync(uiDir, { withFileTypes: true })
	.filter((d) => d.isDirectory())
	.map((d) => d.name)
	.sort();

// Interactive wrappers that must be UI SDK parts underneath.
const UI_SDK_WRAPPERS = [
	'alert-dialog',
	'button',
	'checkbox',
	'dialog',
	'input',
	'label',
	'popover',
	'select',
	'slider',
	'switch'
];
// Presentational only: no UI SDK behavioral equivalent; token wrappers.
const PRESENTATIONAL = ['alert', 'badge', 'card', 'responsive-image', 'skeleton'];

for (const name of uiDirs) {
	const files = walk(join(uiDir, name), ['.svelte', '.ts']).filter((f) => !f.includes('.stories.'));
	const src = files.map((f) => readFileSync(f, 'utf8')).join('\n');
	if (UI_SDK_WRAPPERS.includes(name)) {
		if (!src.includes(`@ui-sdk/svelte/${name}`))
			fail('ui-sdk-wrapper', `src/lib/components/ui/${name}`, `must import @ui-sdk/svelte/${name}`);
	} else if (!PRESENTATIONAL.includes(name)) {
		fail(
			'unclassified-ui-component',
			`src/lib/components/ui/${name}`,
			'classify as UI SDK wrapper or documented presentational in scripts/check-ui-sdk.mjs + docs/design-system.md'
		);
	}
}
for (const name of UI_SDK_WRAPPERS)
	if (!uiDirs.includes(name)) fail('missing-ui-sdk-wrapper', name, 'wrapper directory missing');

// Alert is presentational, but its dismiss control is interactive: Button.
const alertSrc = readFileSync(join(uiDir, 'alert/alert.svelte'), 'utf8');
if (!alertSrc.includes("from '../button/button.svelte'"))
	fail('alert-dismiss-button', 'src/lib/components/ui/alert', 'dismiss must use Button wrapper');

// Outside the wrapper layer: no raw interactive elements, no hand-rolled
// ARIA widget roles, no native confirm/alert/prompt, no hand dismissal,
// and no direct @ui-sdk imports (go through wrappers so tokens apply).
const appFiles = walk(join(root, 'src'), ['.svelte', '.ts']).filter(
	(f) => !f.includes('/components/ui/') && !f.includes('/paraglide/') && !f.includes('.stories.')
);
const FORBIDDEN = [
	{
		rule: 'raw-interactive-element',
		re: /<(button|select|input|textarea)[\s>]/,
		msg: 'use the ui wrapper (Button/Select/Input/Checkbox/Slider/Switch)'
	},
	{
		rule: 'hand-rolled-widget-role',
		re: /role="(dialog|alertdialog|menu|menubar|listbox|combobox|tablist|tab|switch|checkbox|radio|slider|tooltip|tree|toolbar)"/,
		msg: 'UI SDK owns widget roles'
	},
	{ rule: 'native-confirm', re: /\b(confirm|alert|prompt)\(/, msg: 'use AlertDialog wrapper' },
	{
		rule: 'hand-dismissal',
		re: /key === 'Escape'|key === "Escape"/,
		msg: 'UI SDK Dialog/Popover/Select own Escape dismissal'
	},
	{
		rule: 'direct-ui-sdk-import',
		re: /from '@ui-sdk\//,
		msg: 'import the wrapper in src/lib/components/ui so DESIGN.md tokens apply'
	}
];
for (const file of appFiles) {
	const rel = relative(root, file);
	readFileSync(file, 'utf8')
		.split('\n')
		.forEach((line, i) => {
			for (const { rule, re, msg } of FORBIDDEN)
				if (re.test(line)) fail(rule, `${rel}:${i + 1}`, msg);
		});
}

const metrics = {
	uiComponents: uiDirs.length,
	uiSdkWrappers: UI_SDK_WRAPPERS.length,
	presentational: PRESENTATIONAL.length,
	appFilesScanned: appFiles.length
};
console.log('UI SDK metrics:', JSON.stringify(metrics));
if (violations.length) {
	console.error(`\ncheck:ui-sdk FAILED — ${violations.length} violation(s):`);
	for (const v of violations) console.error(`  [${v.rule}] ${v.where} — ${v.detail}`);
	process.exit(1);
}
console.log('check:ui-sdk OK — Stitch owns the look, UI SDK owns the behavior');
