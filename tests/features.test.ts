import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql';
import { eq, sql } from 'drizzle-orm';
import { Effect } from 'effect';
import { readFileSync } from 'node:fs';
import * as schema from '../src/lib/server/db/schema';
import type { Db } from '../src/lib/server/db';
import { createOrganization } from '../src/lib/server/services/org';
import {
	acceptInvitation,
	changeMemberRole,
	inviteMember,
	removeMember
} from '../src/lib/server/services/members';
import {
	listNotifications,
	markAllNotificationsRead,
	notify
} from '../src/lib/server/services/notifications';
import { drainOutboxImpl } from '../src/lib/server/services/outbox';
import { checkRateLimit } from '../src/lib/server/services/rate-limit';
import {
	adminOverview,
	bulkTransitionItems,
	exportItemsCsv,
	globalSearch
} from '../src/lib/server/services/admin';
import { createItem } from '../src/lib/server/services/items';
import { ForbiddenError, type Tenant } from '../src/lib/server/services/tenant';

const run = <T, E>(e: Effect.Effect<T, E>) => Effect.runPromise(e);
let db: Db;
let owner: Tenant;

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
		['owner-1', 'owner@test.dev'],
		['invitee-1', 'invitee@test.dev'],
		['invitee-2', 'invitee2@test.dev']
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
	owner = await run(createOrganization(db, 'owner-1', 'Org Features'));
});

describe('members: invite / accept / role / remove', () => {
	it('invite is single-pending (race) and accept joins exactly once', async () => {
		const invites = await Promise.allSettled([
			run(
				inviteMember(db, owner, { email: 'invitee@test.dev', role: 'member', baseUrl: 'http://x' })
			),
			run(
				inviteMember(db, owner, { email: 'invitee@test.dev', role: 'member', baseUrl: 'http://x' })
			)
		]);
		expect(invites.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		expect(invites.filter((r) => r.status === 'rejected')).toHaveLength(1);
		const winner = invites.find((r) => r.status === 'fulfilled') as PromiseFulfilledResult<{
			invitePath: string;
		}>;
		const token = winner.value.invitePath.split('/invite/')[1];

		// Wrong email cannot accept.
		await expect(
			run(acceptInvitation(db, { id: 'invitee-2', email: 'invitee2@test.dev' }, token))
		).rejects.toMatchObject({ code: 'forbidden' });

		// Two simultaneous accepts: exactly one membership.
		const accepts = await Promise.allSettled([
			run(acceptInvitation(db, { id: 'invitee-1', email: 'invitee@test.dev' }, token)),
			run(acceptInvitation(db, { id: 'invitee-1', email: 'invitee@test.dev' }, token))
		]);
		expect(accepts.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		const memberships = await db
			.select()
			.from(schema.membership)
			.where(eq(schema.membership.userId, 'invitee-1'));
		expect(memberships).toHaveLength(1);
		expect(memberships[0].role).toBe('member');
	});

	it('role change + remove guards: owner untouchable, typed errors', async () => {
		const changed = await run(changeMemberRole(db, owner, { userId: 'invitee-1', role: 'viewer' }));
		expect(changed.role).toBe('viewer');
		await expect(
			run(changeMemberRole(db, owner, { userId: 'owner-1', role: 'member' }))
		).rejects.toBeInstanceOf(ForbiddenError);
		await expect(run(removeMember(db, owner, 'owner-1'))).rejects.toMatchObject({
			code: 'forbidden'
		});
		const viewer: Tenant = { ...owner, userId: 'invitee-1', role: 'viewer' };
		await expect(
			run(inviteMember(db, viewer, { email: 'x@test.dev', role: 'member', baseUrl: 'http://x' }))
		).rejects.toMatchObject({ code: 'forbidden', _tag: 'ForbiddenError' });
		await run(removeMember(db, owner, 'invitee-1'));
		const left = await db
			.select()
			.from(schema.membership)
			.where(eq(schema.membership.userId, 'invitee-1'));
		expect(left).toHaveLength(0);
	});
});

describe('notifications 3 layers', () => {
	it('inbox dedupe + mark-all conditional', async () => {
		await notify(db, {
			organizationId: owner.organizationId,
			userId: 'owner-1',
			type: 't',
			title: 'أهلًا',
			dedupeKey: 'dedupe-1'
		});
		await notify(db, {
			organizationId: owner.organizationId,
			userId: 'owner-1',
			type: 't',
			title: 'أهلًا',
			dedupeKey: 'dedupe-1'
		});
		const list = await run(listNotifications(db, owner));
		expect(list.notifications.filter((n) => n.title === 'أهلًا')).toHaveLength(1);
		expect(list.unread).toBeGreaterThanOrEqual(1);
		const first = await run(markAllNotificationsRead(db, owner));
		const second = await run(markAllNotificationsRead(db, owner));
		expect(first.marked).toBeGreaterThanOrEqual(1);
		expect(second.marked).toBe(0);
	});

	it('outbox drainer: two simultaneous drains claim each row once', async () => {
		await db.insert(schema.outbox).values({
			id: 'outbox-race-1',
			organizationId: owner.organizationId,
			type: 'email.notification',
			payloadJson: JSON.stringify({ to: 'owner@test.dev', subject: 'hi', body: 'x' }),
			status: 'pending',
			attempts: 0,
			createdAt: new Date()
		});
		let sends = 0;
		const adapter = {
			send: async () => {
				sends += 1;
				await new Promise((r) => setTimeout(r, 20));
				return { driver: 'resend' as const, delivered: true };
			}
		};
		const [a, b] = await Promise.all([
			drainOutboxImpl(db, {}, adapter),
			drainOutboxImpl(db, {}, adapter)
		]);
		// Welcome + invite rows from earlier steps may also drain; the raced
		// row itself must be sent exactly once and settled with cleared payload.
		expect(a.claimed + b.claimed).toBe(
			a.sent + b.sent + a.skippedLog + b.skippedLog + a.dead + b.dead + a.retried + b.retried
		);
		const row = await db.select().from(schema.outbox).where(eq(schema.outbox.id, 'outbox-race-1'));
		expect(row[0].status).toBe('sent');
		expect(row[0].attempts).toBe(1);
		expect(row[0].payloadJson).toBe('{}');
		expect(sends).toBeGreaterThanOrEqual(1);
	});
});

describe('rate limit atomic counter', () => {
	it('20 simultaneous attempts: exactly the limit passes', async () => {
		const results = await Promise.all(
			Array.from({ length: 20 }, () => checkRateLimit(db, 'login:test', 15, 900))
		);
		expect(results.filter((r) => r.allowed)).toHaveLength(15);
		expect(results.filter((r) => !r.allowed)).toHaveLength(5);
		expect(Math.max(...results.map((r) => r.count))).toBe(20);
	});
});

describe('admin overview / bulk / export / search', () => {
	it('KPIs + series + audit from real rows; bulk conditional; CSV; Arabic search', async () => {
		const item = await run(
			createItem(db, owner, { title: 'مهمة المدرسة الكبيرة', idempotencyKey: 'feat-item-1' })
		);
		const overview = await run(adminOverview(db, owner));
		expect(overview.kpis.itemsTotal).toBeGreaterThanOrEqual(4);
		expect(overview.series).toHaveLength(14);
		expect(overview.audit.length).toBeGreaterThan(0);

		const bulk = await run(
			bulkTransitionItems(db, owner, { ids: [item.id, item.id], to: 'active' })
		);
		expect(bulk.changed).toBe(1);
		const again = await run(bulkTransitionItems(db, owner, { ids: [item.id], to: 'active' }));
		expect(again.changed).toBe(0);

		const csv = await run(exportItemsCsv(db, owner));
		expect(csv.filename).toBe('items.csv');
		expect(csv.csv).toContain('مهمة المدرسة');

		// ة/ه normalization: query with ه finds title with ة.
		const found = await run(globalSearch(db, owner, 'المدرسه'));
		expect(found.items.some((i) => i.id === item.id)).toBe(true);
	});
});
