#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it in CI
/**
 * i18n gate (docs/i18n.md). Static, dependency-free, CI-enforced.
 * Fails on:
 *  1. messages/ar.json vs messages/en.json key mismatch, empty values, or
 *     mismatched {placeholders} between locales.
 *  2. Hardcoded Arabic anywhere in src/routes + src/lib/features
 *     (.svelte/.ts, comments stripped) — every visible string goes through
 *     Paraglide `m.*()`, or English silently breaks (the Mawid bug).
 *  3. Hardcoded visible English: markup text nodes, literal
 *     aria-label/title/placeholder/alt/label attributes, and toast('…')
 *     string literals in the same trees.
 *  4. `m.<key>()` calls whose key does not exist in messages/.
 * Narrow allowlists below (exact values, each justified). A one-off
 * justified exception carries `i18n-allow: <reason>` on the same or the
 * previous line (same convention as perf-allow). Storybook stories
 * (*.stories.svelte) are exempt: Arabic story names are the RTL gate's
 * requirement, not shipped UI.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

// Exact Arabic allowed per file: the text-only language toggle label
// (Zeyad's rule: EN/عربي capsule, never an icon) and its identity-demo twin.
export const ARABIC_ALLOWLIST = {
	'src/routes/+layout.svelte': ['عربي'],
	'src/lib/features/identity/IdentityPreview.svelte': ['EN / عربي']
};

// Exact visible-English values that are not translatable copy.
export const ENGLISH_ALLOWLIST = new Set([
	'EN', // language toggle label (paired with عربي)
	'EN / عربي', // identity demo of the toggle
	'RTL', // technical acronym badge on the landing page
	'VIP', // identity demo badge, same in both locales
	'name@example.com' // example email placeholder, not copy
]);

const VISIBLE_ATTRS = ['aria-label', 'title', 'placeholder', 'alt', 'label'];

/** Replace comment/script/style bodies with spaces, keeping line numbers. */
function blank(text, regex) {
	return text.replace(regex, (m) => m.replace(/[^\n]/g, ' '));
}
function stripComments(src) {
	return blank(blank(blank(src, /<!--[\s\S]*?-->/g), /\/\*[\s\S]*?\*\//g), /(^|[^:])\/\/[^\n]*/g);
}

/** ar/en parity: same keys, non-empty, same {placeholders}. */
export function checkMessages(ar, en) {
	const failures = [];
	const arKeys = Object.keys(ar).filter((k) => k !== '$schema');
	const enKeys = Object.keys(en).filter((k) => k !== '$schema');
	for (const k of arKeys)
		if (!(k in en)) failures.push(`messages: "${k}" in ar.json, missing in en.json`);
	for (const k of enKeys)
		if (!(k in ar)) failures.push(`messages: "${k}" in en.json, missing in ar.json`);
	const placeholders = (v) =>
		[...String(v).matchAll(/\{(\w+)\}/g)]
			.map((m) => m[1])
			.sort()
			.join(',');
	for (const k of arKeys) {
		if (!(k in en)) continue;
		if (!String(ar[k]).trim() || !String(en[k]).trim())
			failures.push(`messages: "${k}" is empty in ar or en`);
		if (placeholders(ar[k]) !== placeholders(en[k]))
			failures.push(
				`messages: "${k}" placeholders differ (ar {${placeholders(ar[k])}} vs en {${placeholders(en[k])}})`
			);
	}
	return { failures, keyCount: arKeys.length };
}

/**
 * Scan one source file. `relPath` is repo-relative with forward slashes.
 * `knownKeys` (optional Set) enables the m.<key>() existence check.
 * Returns failure strings "path:line …".
 */
export function scanSource(relPath, src, knownKeys) {
	const failures = [];
	const noComments = stripComments(src);
	const lines = noComments.split('\n');
	const allowedArabic = ARABIC_ALLOWLIST[relPath] ?? [];
	const exempt = (i) =>
		/i18n-allow:/.test(src.split('\n')[i] ?? '') ||
		/i18n-allow:/.test(src.split('\n')[i - 1] ?? '');

	lines.forEach((line, i) => {
		if (exempt(i)) return;
		// 2. hardcoded Arabic (minus the exact allowlisted toggle label)
		let probe = line;
		for (const token of allowedArabic) probe = probe.split(token).join('');
		if (ARABIC.test(probe))
			failures.push(
				`${relPath}:${i + 1} hardcoded Arabic — move it to messages/ar.json+en.json and use m.*(): ${line.trim().slice(0, 90)}`
			);
		// 3a. toast('…') / toast.success('…') literals
		for (const m of line.matchAll(/\btoast(?:\.\w+)?\(\s*(['"`])((?:(?!\1).)+)\1/g)) {
			const literal = m[2].replace(/\$\{[^}]*\}/g, ''); // interpolations are code, not copy
			if (/[A-Za-z\u0600-\u06FF]{2,}/.test(literal) && !ENGLISH_ALLOWLIST.has(literal.trim()))
				failures.push(`${relPath}:${i + 1} hardcoded toast text "${m[2]}" — use m.*()`);
		}
		// 4. m.<key>() must exist
		if (knownKeys) {
			for (const m of line.matchAll(/\bm\.(\w+)\s*\(/g)) {
				if (!knownKeys.has(m[1]))
					failures.push(`${relPath}:${i + 1} m.${m[1]}() has no key in messages/ar.json+en.json`);
			}
		}
	});

	if (relPath.endsWith('.svelte')) {
		// Markup only: script/style bodies are code, not visible copy.
		const markup = blank(
			blank(noComments, /<script[\s\S]*?<\/script>/g),
			/<style[\s\S]*?<\/style>/g
		);
		markup.split('\n').forEach((line, i) => {
			if (exempt(i)) return;
			// 3b. visible text nodes (expressions removed)
			for (const m of line.matchAll(/>([^<>{}]+)</g)) {
				const text = m[1].replace(/&[a-z]+;/g, ' ').trim();
				if (/[A-Za-z]{2,}/.test(text) && !ENGLISH_ALLOWLIST.has(text))
					failures.push(`${relPath}:${i + 1} hardcoded visible text "${text}" — use m.*()`);
			}
			// 3c. literal visible attributes (expression values are skipped)
			for (const attr of VISIBLE_ATTRS) {
				for (const m of line.matchAll(new RegExp(`(?<![-\\w])${attr}="([^"{}]*)"`, 'g'))) {
					const text = m[1].trim();
					if (/[A-Za-z]{2,}/.test(text) && !ENGLISH_ALLOWLIST.has(text))
						failures.push(`${relPath}:${i + 1} hardcoded ${attr}="${text}" — use m.*()`);
				}
			}
		});
	}
	return failures;
}

function walk(dir) {
	const out = [];
	for (const name of readdirSync(dir)) {
		const full = join(dir, name);
		if (statSync(full).isDirectory()) out.push(...walk(full));
		else if (/\.(svelte|ts)$/.test(name) && !name.endsWith('.stories.svelte')) out.push(full);
	}
	return out;
}

export function checkI18n(root) {
	const ar = JSON.parse(readFileSync(join(root, 'messages/ar.json'), 'utf8'));
	const en = JSON.parse(readFileSync(join(root, 'messages/en.json'), 'utf8'));
	const { failures, keyCount } = checkMessages(ar, en);
	const knownKeys = new Set(Object.keys(ar).filter((k) => k !== '$schema'));
	let files = 0;
	for (const tree of ['src/routes', 'src/lib/features']) {
		for (const full of walk(join(root, tree))) {
			files += 1;
			const relPath = relative(root, full).split('\\').join('/');
			failures.push(...scanSource(relPath, readFileSync(full, 'utf8'), knownKeys));
		}
	}
	return { failures, keyCount, files };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const root = fileURLToPath(new URL('..', import.meta.url));
	const { failures, keyCount, files } = checkI18n(root);
	if (failures.length) {
		console.error(`check:i18n FAILED (${failures.length}):`);
		for (const f of failures) console.error(`  ${f}`);
		process.exit(1);
	}
	console.log(
		`check:i18n OK — ${keyCount} keys ar=en, ${files} files scanned (routes+features), no hardcoded ar/en copy`
	);
}
