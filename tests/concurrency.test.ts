import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql';
import { sql } from 'drizzle-orm';
import { Effect } from 'effect';
const run = <T, E>(e: Effect.Effect<T, E>) => Effect.runPromise(e);
import { readFileSync } from 'node:fs';
import * as schema from '../src/lib/server/db/schema';
import type { Db } from '../src/lib/server/db';
import { createItem, listItems, transitionItem } from '../src/lib/server/services/items';
import { createOrganization } from '../src/lib/server/services/org';
import { ServiceError, type Tenant } from '../src/lib/server/services/tenant';
import { createPaymentAdapter, fakePaymentAdapter } from '../src/lib/server/adapters/payments';
import { createEmailAdapter } from '../src/lib/server/adapters/email';

let db: Db;
let tenantA: Tenant;
let tenantB: Tenant;
let viewerA: Tenant;

beforeAll(async () => {
	db = drizzle(createClient({ url: ':memory:' }), { schema }) as Db;
	for (const file of [
		'0000_init.sql',
		'0001_features.sql',
		'0002_p0_examples.sql',
		'0003_perf_indexes.sql',
		'0004_public_booking.sql'
	]) {
		const sqlText = readFileSync(new URL(`../migrations/${file}`, import.meta.url), 'utf8');
		for (const stmt of sqlText
			.split('--> statement-breakpoint')
			.map((s) => s.trim())
			.filter(Boolean)) {
			await db.run(sql.raw(stmt));
		}
	}
	const now = new Date();
	for (const [id, email] of [
		['user-a', 'a@test.dev'],
		['user-b', 'b@test.dev'],
		['user-v', 'v@test.dev']
	]) {
		await db.insert(schema.user).values({
			id,
			name: id,
			email,
			emailVerified: true,
			createdAt: now,
			updatedAt: now
		});
	}
	tenantA = await run(createOrganization(db, 'user-a', 'Org A'));
	tenantB = await run(createOrganization(db, 'user-b', 'Org B'));
	await db.insert(schema.membership).values({
		id: 'm-viewer',
		organizationId: tenantA.organizationId,
		userId: 'user-v',
		role: 'viewer',
		createdAt: now
	});
	viewerA = {
		userId: 'user-v',
		organizationId: tenantA.organizationId,
		organizationName: 'Org A',
		organizationSlug: 'org-a',
		role: 'viewer'
	};
});

describe('cross-tenant isolation', () => {
	it('org B cannot see or transition org A items', async () => {
		const item = await run(
			createItem(db, tenantA, { title: 'A secret', idempotencyKey: 'key-a-0001' })
		);
		const bItems = await run(listItems(db, tenantB));
		expect(bItems.find((i) => i.id === item.id)).toBeUndefined();
		await expect(
			run(transitionItem(db, tenantB, { id: item.id, to: 'active', expectedVersion: 1 }))
		).rejects.toMatchObject({ code: 'not_found' });
	});
});

describe('conditional transition race', () => {
	it('two simultaneous transitions: exactly one wins', async () => {
		const item = await run(
			createItem(db, tenantA, { title: 'race', idempotencyKey: 'key-race-01' })
		);
		const results = await Promise.allSettled([
			run(transitionItem(db, tenantA, { id: item.id, to: 'active', expectedVersion: 1 })),
			run(transitionItem(db, tenantA, { id: item.id, to: 'archived', expectedVersion: 1 }))
		]);
		const ok = results.filter((r) => r.status === 'fulfilled');
		const failed = results.filter((r) => r.status === 'rejected');
		expect(ok).toHaveLength(1);
		expect(failed).toHaveLength(1);
		expect((failed[0] as PromiseRejectedResult).reason).toBeInstanceOf(ServiceError);
		const after = (await run(listItems(db, tenantA))).find((i) => i.id === item.id);
		expect(after?.version).toBe(2);
	});
});

describe('idempotency', () => {
	it('replay same key+payload returns original; different payload conflicts', async () => {
		const first = await run(
			createItem(db, tenantA, { title: 'once', idempotencyKey: 'key-idem-01' })
		);
		const replay = await run(
			createItem(db, tenantA, { title: 'once', idempotencyKey: 'key-idem-01' })
		);
		expect(replay.id).toBe(first.id);
		await expect(
			run(createItem(db, tenantA, { title: 'different', idempotencyKey: 'key-idem-01' }))
		).rejects.toMatchObject({ code: 'conflict' });
	});
	it('two simultaneous creates with same key produce one item', async () => {
		const [r1, r2] = await Promise.all([
			run(createItem(db, tenantA, { title: 'simul', idempotencyKey: 'key-simul-1' })),
			run(createItem(db, tenantA, { title: 'simul', idempotencyKey: 'key-simul-1' }))
		]);
		expect(r1.id).toBe(r2.id);
		const all = await run(listItems(db, tenantA));
		expect(all.filter((i) => i.title === 'simul')).toHaveLength(1);
	});
});

describe('RBAC server-side', () => {
	it('viewer can read but cannot write/transition', async () => {
		await expect(run(listItems(db, viewerA))).resolves.toBeDefined();
		await expect(
			run(createItem(db, viewerA, { title: 'nope', idempotencyKey: 'key-viewer1' }))
		).rejects.toMatchObject({ code: 'forbidden' });
	});
});

describe('adapters degrade without keys', () => {
	it('payment none/manual/fake never throw', async () => {
		const none = createPaymentAdapter({});
		expect((await none.checkout({ organizationId: 'x', amountEgp: 100 })).status).toBe('disabled');
		const manual = createPaymentAdapter({ PAYMENT_MODE: 'manual' });
		const r = await manual.checkout({ organizationId: 'x', amountEgp: 100 });
		expect(r.status).toBe('manual_pending');
		expect(r.reference).toMatch(/^SAHL-/);
		expect(
			(await fakePaymentAdapter.checkout({ organizationId: 'x', amountEgp: 1 })).reference
		).toBe('SAHL-TEST01');
	});
	it('email log driver without keys', async () => {
		const email = createEmailAdapter({});
		const r = await email.send({ to: 'a@test.dev', subject: 'hi', html: '<p>hi</p>' });
		expect(r.driver).toBe('log');
		expect(r.delivered).toBe(false);
	});
});
