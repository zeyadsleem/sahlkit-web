#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it
/**
 * Install every shadcn-svelte registry:ui component (style from
 * components.json) directly from the official registry JSON.
 *
 * Why not only the CLI? `shadcn-svelte add --all` prompts interactively
 * about existing files even with -y, which hangs unattended/agent runs.
 * This script is the deterministic equivalent: same registry, same files,
 * aliases applied from components.json, existing component folders kept
 * (our token/RTL-adapted Button/Input/Label/Select/Switch/Badge/Card/
 * Skeleton/Alert/Table) unless --overwrite is passed.
 *
 * Usage: node scripts/install-shadcn-registry.mjs [--overwrite] [name...]
 * Prints the npm dependencies the registry declares; install them with pnpm.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const config = JSON.parse(readFileSync(join(root, 'components.json'), 'utf8'));
const style = config.style ?? 'nova';
const registryBase = `${config.registry ?? 'https://shadcn-svelte.com/registry'}/styles/${style}`;
const overwrite = process.argv.includes('--overwrite');
const forceAdapted = process.argv.includes('--force-adapted');
// Components carrying SahlKit adaptations (type-* scale, semantic tokens,
// RTL). Overwriting them with raw registry files erases the design system,
// so it needs BOTH flags, named explicitly by a human/agent decision.
const ADAPTED = new Set([
	'button',
	'input',
	'label',
	'select',
	'switch',
	'badge',
	'card',
	'skeleton',
	'alert',
	'table',
	'dialog',
	'sheet',
	'drawer',
	'tabs',
	'empty',
	'typography'
]);
if (overwrite && !forceAdapted) {
	console.error(
		'Refusing --overwrite: it would erase SahlKit adaptations in ' +
			[...ADAPTED].join(', ') +
			'. Re-run with --overwrite --force-adapted only if you intend to ' +
			're-apply the type-*/token/RTL adaptations afterwards (post-install ' +
			'transforms below cover the mechanical part).'
	);
	process.exit(2);
}

/** Mechanical post-install transforms: re-apply design-system rules to
 *  freshly installed registry files (dead cn-font-heading, Arabic
 *  tracking-tight, backdrop blur, raw amber). */
function postInstall(content) {
	return content
		.replace(/cn-font-heading\s*/g, '')
		.replace(/\s*tracking-tight/g, '')
		.replace(/\s*supports-backdrop-filter:backdrop-blur-xs/g, '')
		.replace(/text-amber-700 dark:text-amber-300/g, 'text-warning')
		.replace(/text-amber-950/g, 'text-gold-foreground');
}
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const aliasMap = [
	['$UTILS$', config.aliases.utils],
	['$COMPONENTS$', config.aliases.components],
	['$UI$', config.aliases.ui],
	['$HOOKS$', config.aliases.hooks],
	['$LIB$', config.aliases.lib]
];
function applyAliases(content) {
	let out = content;
	for (const [token, alias] of aliasMap) out = out.split(token).join(alias);
	return out;
}

/**
 * The CLI rewrites <IconPlaceholder lucide="ChevronDownIcon" .../> to the
 * chosen icon library at install time; do the same for Lucide (our only
 * icon library): keep class, data and aria attrs, drop other libraries' names.
 */
function transformIcons(content) {
	if (!content.includes('IconPlaceholder')) return content;
	const used = new Set();
	let out = content.replace(/<IconPlaceholder([\s\S]*?)\/>/g, (_m, attrs) => {
		const lucide = attrs.match(/lucide="([A-Za-z]+)Icon"/)?.[1];
		if (!lucide) return '';
		used.add(lucide);
		const kept = attrs
			.replace(/\s+(lucide|tabler|hugeicons|phosphor|remixicon)="[^"]*"/g, '')
			.trim();
		return `<${lucide}${kept ? ' ' + kept.replace(/\s+/g, ' ') : ''} />`;
	});
	out = out.replace(
		/import IconPlaceholder from "[^"]+";/,
		`import { ${[...used].sort((a, b) => a.localeCompare(b)).join(', ')} } from '@lucide/svelte';`
	);
	return out;
}

async function fetchJson(url) {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`${url} → ${res.status}`);
	return res.json();
}

const index = await fetchJson(`${registryBase}/index.json`);
const uiItems = index.filter(
	(i) => i.type === 'registry:ui' && (only.length === 0 || only.includes(i.name))
);
const deps = new Set();
const devDeps = new Set();
let installed = 0;
let skipped = 0;

for (const item of uiItems) {
	const dir = join(root, 'src/lib/components/ui', item.name);
	if (existsSync(dir) && !overwrite) {
		// Still apply the icon transform so re-runs fix earlier installs.
		for (const f of readdirSync(dir)) {
			if (!f.endsWith('.svelte')) continue;
			const fp = join(dir, f);
			const before = readFileSync(fp, 'utf8');
			const after = transformIcons(before);
			if (after !== before) writeFileSync(fp, after);
		}
		skipped++;
		continue;
	}
	const data = await fetchJson(`${registryBase}/${item.relativeUrl}`);
	for (const d of data.dependencies ?? []) deps.add(d);
	for (const d of data.devDependencies ?? []) devDeps.add(d);
	for (const file of data.files ?? []) {
		// Registry targets are ui-relative ("accordion/accordion.svelte")
		// or alias-prefixed for lib/hook files; ui items stay under ui/.
		const target = file.target.replace(/^\$UI\$\//, '');
		const dest = join(root, 'src/lib/components/ui', target);
		mkdirSync(dirname(dest), { recursive: true });
		writeFileSync(dest, postInstall(transformIcons(applyAliases(file.content))));
	}
	installed++;
	console.log(`installed ${item.name}`);
}
console.log(
	`\n${installed} installed, ${skipped} existing kept, ${uiItems.length} registry:ui total`
);
console.log('dependencies:', [...deps].sort((a, b) => a.localeCompare(b)).join(' ') || '(none)');
console.log(
	'devDependencies:',
	[...devDeps].sort((a, b) => a.localeCompare(b)).join(' ') || '(none)'
);
