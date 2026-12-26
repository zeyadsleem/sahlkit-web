#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it in CI
/**
 * Performance gate (speed-engineer skill, docs/performance.md).
 * Static, dependency-free, CI-enforced. Fails on:
 *  1. FK column or tenant column (organization_id) with no leading
 *     index/unique/primary-key — SQLite does not index FKs for you, and
 *     the tenant column is our RLS-equivalent filter on every query.
 *  2. List query (`select … from …`) with no `.limit(` in the statement
 *     (count(*) aggregates exempt). Every list is paginated/capped
 *     server-side; never download a table to filter in JS.
 *  3. Read N+1 shape: `await … .select(` inside a for/while loop body.
 *     Conditional-claim UPDATEs in loops are the concurrency pattern and
 *     are NOT flagged. A justified exception carries a
 *     `// perf-allow: <reason>` comment on the loop or query line.
 * Bare `.select()` (select *) is counted as a warning, not a failure.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const failures = [];
const warnings = [];

/* ---------- 1. schema index coverage ---------- */
const schema = readFileSync(join(root, 'src/lib/server/db/schema.ts'), 'utf8');

// SQL-side indexes (partial uniques etc. that live only in migrations).
const sqlLeading = new Map(); // table -> Set<first column (sql name)>
for (const file of readdirSync(join(root, 'migrations')).filter((f) => f.endsWith('.sql'))) {
	const sql = readFileSync(join(root, 'migrations', file), 'utf8');
	for (const m of sql.matchAll(
		/CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?`?\w+`? ON `?(\w+)`? \(`?(\w+)`?/gi
	)) {
		if (!sqlLeading.has(m[1])) sqlLeading.set(m[1], new Set());
		sqlLeading.get(m[1]).add(m[2]);
	}
}

const tableBlocks = schema.split(/(?=export const \w+ = sqliteTable\()/);
let tables = 0;
let fkChecked = 0;
for (const block of tableBlocks) {
	const head = block.match(/export const (\w+) = sqliteTable\(\s*'(\w+)'/);
	if (!head) continue;
	tables += 1;
	const [, , table] = head;

	// Declared indexes: first column of each index()/uniqueIndex().
	const leading = new Set(sqlLeading.get(table) ?? []);
	for (const m of block.matchAll(/(?:uniqueIndex|index)\('[^']+'\)\.on\(t\.(\w+)/g)) {
		leading.add(m[1]);
	}

	// Columns: `\tprop: text('sql_name')…chain…` until next column/table end.
	const colRe = /^\t+(\w+): (?:text|integer|real|blob)\('(\w+)'\)/gm;
	const cols = [...block.matchAll(colRe)];
	for (let i = 0; i < cols.length; i += 1) {
		const prop = cols[i][1];
		const sqlName = cols[i][2];
		const end = i + 1 < cols.length ? cols[i + 1].index : block.length;
		const chain = block.slice(cols[i].index, end);
		const covered =
			chain.includes('.primaryKey()') ||
			chain.includes('.unique()') ||
			leading.has(prop) ||
			leading.has(sqlName);
		if (chain.includes('.references(')) {
			fkChecked += 1;
			if (!covered)
				failures.push(
					`schema: ${table}.${sqlName} is a foreign key with no leading index (SQLite scans the table on every join/delete)`
				);
		}
		if (sqlName === 'organization_id' && !covered) {
			failures.push(
				`schema: ${table}.organization_id (tenant filter) does not lead any index/unique`
			);
		}
	}
}

/* ---------- 2+3. query shape in src ---------- */
function tsFiles(dir) {
	const out = [];
	for (const name of readdirSync(dir)) {
		const p = join(dir, name);
		if (statSync(p).isDirectory()) {
			if (name !== 'paraglide') out.push(...tsFiles(p));
		} else if (name.endsWith('.ts')) out.push(p);
	}
	return out;
}

let listQueries = 0;
let bareSelects = 0;
for (const file of tsFiles(join(root, 'src'))) {
	const text = readFileSync(file, 'utf8');
	const rel = file.slice(root.length);
	const lineOf = (idx) => text.slice(0, idx).split('\n').length;

	for (const m of text.matchAll(/\.select\(([^)]*)\)\s*\.from\(/g)) {
		if (m[1].trim() === '') bareSelects += 1;
		if (/count\(\*\)/.test(m[1])) continue;
		const stmtEnd = text.indexOf(';', m.index);
		const stmt = text.slice(m.index, stmtEnd === -1 ? undefined : stmtEnd);
		listQueries += 1;
		if (!stmt.includes('.limit(') && !stmt.includes('perf-allow:')) {
			failures.push(
				`${rel}:${lineOf(m.index)} list query with no .limit( — paginate/cap server-side (docs/performance.md)`
			);
		}
	}

	// Read N+1: awaited .select( inside a for/while body (brace-tracked).
	const lines = text.split('\n');
	let loopDepth = -1;
	let depth = 0;
	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		const opens = (line.match(/\{/g) ?? []).length;
		const closes = (line.match(/\}/g) ?? []).length;
		if (loopDepth === -1 && /\b(for|while)\s*\(/.test(line) && opens > closes) {
			loopDepth = depth;
			if (line.includes('perf-allow:')) loopDepth = -2; // justified loop
		} else if (loopDepth >= 0) {
			const next = lines[i + 1] ?? '';
			if (
				(/await[^;]*\.select\(/.test(line) ||
					(/\bawait\b/.test(line) && /^\s*\.select\(/.test(next))) &&
				!line.includes('perf-allow:')
			) {
				failures.push(
					`${rel}:${i + 1} awaited .select( inside a loop (N+1 read) — batch with inArray/join, or justify with // perf-allow: <reason>`
				);
			}
			if (depth + opens - closes <= loopDepth) loopDepth = -1;
		} else if (loopDepth === -2 && depth + opens - closes <= depth) {
			loopDepth = -1;
		}
		depth += opens - closes;
	}
}

if (bareSelects > 0)
	warnings.push(
		`${bareSelects} bare .select() (select *) — select only needed columns on wide tables`
	);

console.log(
	`check:perf — ${tables} tables, ${fkChecked} FK columns, ${listQueries} list queries scanned`
);
for (const w of warnings) console.log(`  warning: ${w}`);
if (failures.length) {
	console.error(`\ncheck:perf FAILED (${failures.length}):`);
	for (const f of failures) console.error(`  - ${f}`);
	process.exit(1);
}
console.log('check:perf OK — FK/tenant indexes lead, lists limited, no read N+1 shape.');
