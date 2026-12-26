import { createClient } from '@libsql/client';
import { drizzle as drizzleLibsql, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { drizzle as drizzleD1 } from 'drizzle-orm/d1';
import * as schema from './schema';
import { getEnv } from '../env';

export type Db = LibSQLDatabase<typeof schema>;
let localDb: Db | null = null;

/** D1 binding on Cloudflare; local libSQL/SQLite file otherwise (zero keys). */
export function getDb(): Db {
	const d1 = getEnv().DB;
	if (d1) return drizzleD1(d1, { schema }) as unknown as Db;
	if (!localDb) {
		const url = getEnv().DATABASE_URL ?? 'file:local.db';
		localDb = drizzleLibsql(createClient({ url }), { schema });
	}
	return localDb;
}
export { schema };
