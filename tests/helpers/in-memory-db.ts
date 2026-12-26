/**
 * Shared in-memory DB for integration/acceptance tests: real libSQL
 * (:memory:, node client) + the real Drizzle migrations, in order.
 * Nothing here mocks SQL — guards/constraints run exactly as in D1.
 */
import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql';
import { sql } from 'drizzle-orm';
import { readFileSync, readdirSync } from 'node:fs';
import * as schema from '../../src/lib/server/db/schema';
import type { Db } from '../../src/lib/server/db';

export async function createInMemoryDb(): Promise<Db> {
	const db = drizzle(createClient({ url: ':memory:' }), { schema }) as Db;
	const migrations = readdirSync(new URL('../../migrations/', import.meta.url))
		.filter((f) => f.endsWith('.sql'))
		.sort();
	for (const file of migrations) {
		const text = readFileSync(new URL(`../../migrations/${file}`, import.meta.url), 'utf8');
		for (const stmt of text
			.split('--> statement-breakpoint')
			.map((s) => s.trim())
			.filter(Boolean)) {
			await db.run(sql.raw(stmt));
		}
	}
	return db;
}

export async function seedUser(db: Db, id: string, email = `${id}@test.dev`) {
	const now = new Date();
	await db.insert(schema.user).values({
		id,
		name: id,
		email,
		emailVerified: true,
		createdAt: now,
		updatedAt: now
	});
	return { id, email };
}
