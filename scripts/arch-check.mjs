#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it in CI
/**
 * Architecture layer check (CI gate).
 * Backend onion:  domain → services → infra (db/adapters) → Hono/oRPC adapters (api)
 * Frontend:       components/ui → features → routes (pages)
 * shared/ (oRPC contract) must never import server code.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('../src', import.meta.url).pathname;
const rules = [
	// [fromDir, forbidden import substrings, why]
	[
		'lib/domain',
		['lib/server', 'lib/features', 'lib/components', 'routes', '$app'],
		'domain is pure'
	],
	['lib/shared', ['lib/server', 'routes', '$app'], 'contract is shared client+server'],
	['lib/components/ui', ['lib/features', 'lib/server', 'routes'], 'UI primitives know nobody'],
	['lib/features', ['lib/server', 'routes'], 'features sit above UI, below pages'],
	[
		'lib/server/services',
		['server/api', 'lib/features', 'lib/components', 'routes'],
		'services depend on domain+infra only'
	],
	[
		'lib/server/db',
		['server/services', 'server/api', 'lib/features', 'routes'],
		'infra knows no services/api'
	],
	['lib/server/adapters', ['server/services', 'server/api', 'routes'], 'adapters are infra'],
	[
		'lib/server/api',
		['lib/features', 'lib/components', 'routes'],
		'API adapters wrap services, not UI'
	]
];

function walk(dir) {
	return readdirSync(dir).flatMap((name) => {
		const p = join(dir, name);
		return statSync(p).isDirectory() ? walk(p) : /\.(ts|svelte)$/.test(name) ? [p] : [];
	});
}

let violations = 0;
for (const file of walk(root)) {
	const rel = relative(root, file);
	const src = readFileSync(file, 'utf8');
	const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
	for (const [fromDir, forbidden, why] of rules) {
		if (!rel.startsWith(fromDir)) continue;
		for (const imp of imports) {
			if (forbidden.some((f) => imp.includes(f))) {
				console.error(`ARCH ${rel}: imports "${imp}" — ${why}`);
				violations++;
			}
		}
	}
}
if (violations) {
	console.error(`arch-check: ${violations} violation(s)`);
	process.exit(1);
}

// Modular monolith boundaries: a feature module is imported only through
// its public index.ts; backend service modules talk only via the shared
// kernel (tenant), the event module (notifications/outbox), or db-errors.
for (const file of walk(root)) {
	const rel = relative(root, file);
	const src = readFileSync(file, 'utf8');
	const imports = [...src.matchAll(/from\s+['\"]([^'\"]+)['\"]/g)].map((m) => m[1]);
	for (const imp of imports) {
		const feat = imp.match(/features\/(\w+)\/(.+)$/);
		if (feat && !rel.startsWith(`lib/features/${feat[1]}/`) && feat[2] !== 'index.ts') {
			console.error(`ARCH ${rel}: deep import "${imp}" — use features/${feat[1]}/index.ts`);
			violations++;
		}
		if (rel.startsWith('lib/server/services/') && /^\.\/[a-z-]+$/.test(imp)) {
			const target = imp.slice(2);
			const self = rel.split('/').pop().replace('.ts', '');
			if (!['tenant', 'notifications', 'outbox', 'db-errors', self].includes(target)) {
				console.error(`ARCH ${rel}: service imports sibling "${imp}" — go via router/events`);
				violations++;
			}
		}
	}
}
if (violations) {
	console.error(`arch-check: ${violations} violation(s)`);
	process.exit(1);
}
console.log('arch-check: modular monolith boundaries OK');
