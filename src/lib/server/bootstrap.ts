import { sql } from 'drizzle-orm';
import { getDb, type Db } from './db';
// Generated Drizzle migrations, bundled so a fresh DB (local file or new D1)
// self-provisions on first request with zero manual steps, and an existing
// production DB upgrades additively (guarded ALTERs, IF NOT EXISTS creates)
// without touching existing accounts or data.
import migration0000 from '../../../migrations/0000_init.sql?raw';
import migration0001 from '../../../migrations/0001_features.sql?raw';
import migration0002 from '../../../migrations/0002_p0_examples.sql?raw';
import migration0003 from '../../../migrations/0003_perf_indexes.sql?raw';
import migration0004 from '../../../migrations/0004_public_booking.sql?raw';

let ready: Promise<void> | null = null;
let failures = 0;
let retryNotBefore = 0;
let lastError: unknown = null;

/** Idempotent first-request bootstrap with bounded backoff (no retry storm). */
export function ensureReady(): Promise<void> {
	if (!ready) {
		if (Date.now() < retryNotBefore) return Promise.reject(lastError);
		ready = bootstrap()
			.then(() => {
				failures = 0;
				retryNotBefore = 0;
				lastError = null;
			})
			.catch((error) => {
				ready = null;
				failures += 1;
				lastError = error;
				const backoff = Math.min(30_000, 1000 * 2 ** Math.min(failures - 1, 5));
				retryNotBefore = Date.now() + backoff + Math.random() * 250;
				console.error('[sahlkit] bootstrap failed', error);
				throw error;
			});
	}
	return ready;
}

const statements = (text: string) =>
	text
		.split('--> statement-breakpoint')
		.map((s) => s.trim())
		.filter(Boolean);

async function bootstrap() {
	const db = getDb();
	const existing = await db.all(
		sql`SELECT name FROM sqlite_master WHERE type='table' AND name='user'`
	);
	if (!existing.length) {
		for (const stmt of statements(migration0000)) await db.run(sql.raw(stmt));
	}
	await upgrade(db, migration0001);
	await upgrade(db, migration0002);
	await upgrade(db, migration0003);
	await upgrade(db, migration0004);
}

/**
 * Apply an additive migration idempotently on every cold start: CREATEs become IF NOT EXISTS,
 * ALTER ... ADD COLUMN runs only when PRAGMA table_info says it is missing.
 * Additive only — never drops or rewrites existing rows.
 */
async function upgrade(db: Db, migration: string) {
	const columns = new Map<string, Set<string>>();
	async function hasColumn(table: string, column: string): Promise<boolean> {
		if (!columns.has(table)) {
			const rows = (await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as {
				name: string;
			}[];
			columns.set(table, new Set(rows.map((r) => r.name)));
		}
		return columns.get(table)!.has(column);
	}
	for (const stmt of statements(migration)) {
		const alter = stmt.match(/ALTER TABLE `(\w+)` ADD COLUMN `(\w+)`/i);
		if (alter) {
			if (await hasColumn(alter[1], alter[2])) continue;
			await db.run(sql.raw(stmt));
			columns.get(alter[1])?.add(alter[2]);
			continue;
		}
		const idempotent = stmt
			.replace(/CREATE TABLE /i, 'CREATE TABLE IF NOT EXISTS ')
			.replace(/CREATE UNIQUE INDEX /i, 'CREATE UNIQUE INDEX IF NOT EXISTS ')
			.replace(/CREATE INDEX /i, 'CREATE INDEX IF NOT EXISTS ');
		await db.run(sql.raw(idempotent));
	}
}
