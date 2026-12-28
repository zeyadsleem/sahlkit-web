#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by tests/stitch-translate.test.ts
/**
 * Stitch DESIGN.md → identity tokens translator (Zeyad, 2026-12-28).
 *
 * The template is an engine, not a look: design authority is each
 * project's Stitch DESIGN.md. This is the missing half of the connector —
 * scripts/stitch-mcp.mjs pulls the screens, this turns the design system
 * into the project's src/identity.css tokens, whole (colors light+dark,
 * fonts, type scale, radius, spacing), never colors-only.
 *
 * Usage:
 *   node scripts/stitch-translate.mjs <path/to/DESIGN.md>
 *     [--out src/identity.css] [--report docs/design/stitch-tokens.json]
 *     [--dry-run]
 *
 * The JSON report lists every extracted token and everything the parser
 * did not recognize, so a silent loss is impossible: unrecognized items
 * are named, not dropped. Font families are reported with the Fontsource
 * package to install — fonts stay local, never Google Fonts.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Extract ```yaml fenced blocks and parse the small subset Stitch emits:
 *  nested maps by indentation, scalar values (quoted or bare). */
export function parseYamlBlocks(markdown) {
	const blocks = [];
	const unrecognized = [];
	for (const match of markdown.matchAll(/```ya?ml\n([\s\S]*?)```/g)) {
		const root = {};
		const stack = [{ indent: -1, node: root }];
		for (const rawLine of match[1].split('\n')) {
			if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
			const indent = rawLine.length - rawLine.trimStart().length;
			const line = rawLine.trim();
			const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
			if (!kv) {
				unrecognized.push(`yaml line: ${line}`);
				continue;
			}
			const [, key, rawValue] = kv;
			while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
			const parent = stack[stack.length - 1].node;
			if (rawValue === '') {
				parent[key] = {};
				stack.push({ indent, node: parent[key] });
			} else {
				parent[key] = rawValue.replace(/^["']|["']$/g, '');
			}
		}
		blocks.push(root);
	}
	return { blocks, unrecognized };
}

const KNOWN_SECTIONS = new Set([
	'colors',
	'typography',
	'spacing',
	'rounded',
	'name',
	'description'
]);

/** Parse a Stitch DESIGN.md into design tokens + an unrecognized list. */
export function parseDesignMd(markdown) {
	const { blocks, unrecognized } = parseYamlBlocks(markdown);
	const tokens = {
		colors: { shared: {}, light: {}, dark: {} },
		typography: {},
		spacing: {},
		rounded: {}
	};
	for (const block of blocks) {
		for (const [section, value] of Object.entries(block)) {
			if (!KNOWN_SECTIONS.has(section)) {
				unrecognized.push(`section: ${section}`);
				continue;
			}
			if (section === 'colors' && value && typeof value === 'object') {
				for (const [name, v] of Object.entries(value)) {
					if ((name === 'light' || name === 'dark') && v && typeof v === 'object') {
						Object.assign(tokens.colors[name], v);
					} else if (typeof v === 'string') {
						tokens.colors.shared[name] = v;
					} else {
						unrecognized.push(`colors.${name}`);
					}
				}
			} else if (['typography', 'spacing', 'rounded'].includes(section)) {
				Object.assign(tokens[section], value);
			}
		}
	}
	// Front-matter / prose the parser cannot turn into tokens is reported,
	// not silently ignored.
	for (const heading of markdown.matchAll(/^##\s+(.+)$/gm)) {
		const name = heading[1].trim();
		if (
			!/overview|colors|typography|layout|spacing|elevation|depth|shapes|motion|voice|components|do/i.test(
				name
			)
		)
			unrecognized.push(`prose section: ${name}`);
	}
	return { tokens, unrecognized };
}

// Stitch (Material-style) color role → template semantic token.
const COLOR_MAP = {
	background: '--background',
	'on-background': '--foreground',
	'surface-container-lowest': '--card',
	'on-surface': '--card-foreground',
	surface: '--popover',
	'on-surface-variant': '--muted-foreground',
	'surface-container': '--muted',
	'surface-variant': '--accent',
	primary: '--primary',
	'on-primary': '--primary-foreground',
	secondary: '--secondary',
	'on-secondary': '--secondary-foreground',
	error: '--destructive',
	'on-error': '--destructive-foreground',
	'outline-variant': '--border',
	outline: '--input',
	success: '--success',
	'on-success': '--success-foreground',
	warning: '--warning',
	'on-warning': '--warning-foreground',
	info: '--info',
	'on-info': '--info-foreground',
	whatsapp: '--whatsapp',
	'on-whatsapp': '--whatsapp-foreground'
};

const pxToRem = (v) => {
	const m = String(v).match(/^([\d.]+)px$/);
	return m && Number(m[1]) <= 100 ? `${parseFloat((Number(m[1]) / 16).toFixed(4))}rem` : String(v);
};

function colorBlock(colors, shared) {
	const lines = [];
	const mapped = new Set();
	for (const [role, token] of Object.entries(COLOR_MAP)) {
		const value = colors[role] ?? shared[role];
		if (value) {
			lines.push(`\t${token}: ${value};`);
			mapped.add(role);
		}
	}
	// Brand/ring derive from primary unless the design names them.
	if (colors.primary ?? shared.primary) {
		lines.push(`\t--ring: ${colors.primary ?? shared.primary};`);
		lines.push(`\t--brand: ${colors.primary ?? shared.primary};`);
		if (colors['on-primary'] ?? shared['on-primary'])
			lines.push(`\t--brand-foreground: ${colors['on-primary'] ?? shared['on-primary']};`);
	}
	// Nothing is lost: every remaining Stitch color keeps its own token.
	for (const [name, value] of [...Object.entries(shared), ...Object.entries(colors)]) {
		if (mapped.has(name) || typeof value !== 'string') continue;
		lines.push(`\t--stitch-${name}: ${value};`);
	}
	return lines;
}

/** Translate parsed tokens into a src/identity.css for the project. */
export function translateToIdentityCss({ tokens }, sourceName = 'DESIGN.md') {
	const { colors, typography, spacing, rounded } = tokens;
	const fonts = [
		...new Set(
			Object.values(typography)
				.map((t) => t?.fontFamily)
				.filter(Boolean)
		)
	];
	const displayFont = typography['display-lg']?.fontFamily ?? typography['headline-lg']?.fontFamily;
	const bodyFont = typography['body-md']?.fontFamily ?? typography['body-lg']?.fontFamily;
	const monoFont = Object.entries(typography).find(([k]) => k.startsWith('mono'))?.[1]?.fontFamily;
	const fontStack = (f) => (f ? `'${f}', system-ui, sans-serif` : null);

	const root = [];
	if (rounded.DEFAULT) root.push(`\t--radius: ${pxToRem(rounded.DEFAULT)};`);
	for (const [k, v] of Object.entries(rounded))
		if (k !== 'DEFAULT') root.push(`\t--radius-${k.toLowerCase()}: ${pxToRem(v)};`);
	if (bodyFont) root.push(`\t--identity-font-sans: ${fontStack(bodyFont)};`);
	if (displayFont) root.push(`\t--identity-font-display: ${fontStack(displayFont)};`);
	if (monoFont) root.push(`\t--identity-font-mono: '${monoFont}', ui-monospace, monospace;`);
	for (const [k, v] of Object.entries(spacing)) root.push(`\t--stitch-spacing-${k}: ${v};`);
	for (const [role, t] of Object.entries(typography)) {
		if (!t || typeof t !== 'object') continue;
		if (t.fontSize) root.push(`\t--type-${role}-size: ${t.fontSize};`);
		if (t.lineHeight) root.push(`\t--type-${role}-leading: ${t.lineHeight};`);
		if (t.fontWeight) root.push(`\t--type-${role}-weight: ${t.fontWeight};`);
	}
	root.push(...colorBlock(colors.light, colors.shared));

	const dark = colorBlock(colors.dark, {});
	const css = [
		`/* Generated by scripts/stitch-translate.mjs from ${sourceName} (Stitch DESIGN.md).`,
		'   Design authority is the project DESIGN.md — regenerate, do not hand-edit',
		'   tokens here. Fonts must be installed locally via Fontsource (see report). */',
		':root {',
		...root,
		'}',
		...(dark.length ? ['.dark {', ...dark, '}'] : []),
		''
	].join('\n');

	const fontsourcePackage = (f) => `@fontsource/${f.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
	return {
		css,
		report: {
			source: sourceName,
			fonts: fonts.map((f) => ({ family: f, install: fontsourcePackage(f) })),
			counts: {
				colorsShared: Object.keys(colors.shared).length,
				colorsLight: Object.keys(colors.light).length,
				colorsDark: Object.keys(colors.dark).length,
				typographyRoles: Object.keys(typography).length,
				spacing: Object.keys(spacing).length,
				rounded: Object.keys(rounded).length
			},
			tokens
		}
	};
}

export function translateDesignMd(markdown, sourceName = 'DESIGN.md') {
	const parsed = parseDesignMd(markdown);
	const { css, report } = translateToIdentityCss(parsed, sourceName);
	return { css, report: { ...report, unrecognized: parsed.unrecognized } };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
	const args = process.argv.slice(2);
	const input = args.find((a) => !a.startsWith('--'));
	const opt = (name, fallback) => {
		const i = args.indexOf(name);
		return i >= 0 ? args[i + 1] : fallback;
	};
	if (!input) {
		console.error(
			'usage: node scripts/stitch-translate.mjs <DESIGN.md> [--out src/identity.css] [--report docs/design/stitch-tokens.json] [--dry-run]'
		);
		process.exit(2);
	}
	const { css, report } = translateDesignMd(readFileSync(input, 'utf8'), input);
	if (args.includes('--dry-run')) {
		console.log(css);
		console.log(JSON.stringify(report, null, 2));
	} else {
		const out = opt('--out', 'src/identity.css');
		const reportPath = opt('--report', 'docs/design/stitch-tokens.json');
		mkdirSync(dirname(out), { recursive: true });
		mkdirSync(dirname(reportPath), { recursive: true });
		writeFileSync(out, css);
		writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
		console.log(
			`stitch-translate: ${JSON.stringify(report.counts)} fonts=${report.fonts.map((f) => f.family).join(', ')} unrecognized=${report.unrecognized.length} -> ${out} + ${reportPath}`
		);
		if (report.unrecognized.length)
			console.log(`unrecognized (named, not dropped): ${report.unrecognized.join('; ')}`);
	}
}
