import { and, desc, eq } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { canTransition, type ItemStatus } from '../../domain/items';
import { Effect } from 'effect';
import { audit, requirePermission, toEffect, type Tenant } from './tenant';
import {
	ConflictError,
	InvalidError,
	NotFoundError,
	StaleError,
	type ServiceFailure
} from '../../domain/errors';

export interface ItemRow {
	id: string;
	title: string;
	status: ItemStatus;
	version: number;
	createdAt: string;
	updatedAt: string;
}
const toRow = (r: typeof s.item.$inferSelect): ItemRow => ({
	id: r.id,
	title: r.title,
	status: r.status as ItemStatus,
	version: r.version,
	createdAt: r.createdAt.toISOString(),
	updatedAt: r.updatedAt.toISOString()
});

async function listItemsImpl(db: Db, tenant: Tenant): Promise<ItemRow[]> {
	requirePermission(tenant, 'items:read');
	const rows = await db
		.select()
		.from(s.item)
		.where(eq(s.item.organizationId, tenant.organizationId))
		.orderBy(desc(s.item.createdAt))
		.limit(500);
	return rows.map(toRow);
}

async function fingerprint(payload: unknown): Promise<string> {
	const buf = await crypto.subtle.digest(
		'SHA-256',
		new TextEncoder().encode(JSON.stringify(payload))
	);
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Idempotent create. Item + idempotency record land in one batch
 * (transactional on D1 and libSQL); the unique (organization_id, key)
 * constraint is the race guard — the loser of a simultaneous duplicate
 * replays the winner's result, or gets 409 if the payload differs.
 */
async function createItemImpl(
	db: Db,
	tenant: Tenant,
	input: { title: string; idempotencyKey: string }
): Promise<ItemRow> {
	requirePermission(tenant, 'items:write');
	const fp = await fingerprint({ title: input.title });
	const existing = await db
		.select()
		.from(s.idempotencyKey)
		.where(
			and(
				eq(s.idempotencyKey.organizationId, tenant.organizationId),
				eq(s.idempotencyKey.key, input.idempotencyKey)
			)
		)
		.limit(1);
	if (existing[0]) {
		if (existing[0].fingerprint !== fp)
			throw new ConflictError('idempotency key reused with different payload');
		return JSON.parse(existing[0].resultJson) as ItemRow;
	}
	const now = new Date();
	const row = {
		id: crypto.randomUUID(),
		organizationId: tenant.organizationId,
		title: input.title,
		status: 'draft',
		version: 1,
		createdBy: tenant.userId,
		createdAt: now,
		updatedAt: now
	};
	const result = toRow(row as typeof s.item.$inferSelect);
	try {
		await db.batch([
			db.insert(s.item).values(row),
			db.insert(s.idempotencyKey).values({
				id: crypto.randomUUID(),
				organizationId: tenant.organizationId,
				key: input.idempotencyKey,
				fingerprint: fp,
				resultJson: JSON.stringify(result),
				createdAt: now
			})
		]);
	} catch (err) {
		// Lost a simultaneous-duplicate race: replay the winner.
		const winner = await db
			.select()
			.from(s.idempotencyKey)
			.where(
				and(
					eq(s.idempotencyKey.organizationId, tenant.organizationId),
					eq(s.idempotencyKey.key, input.idempotencyKey)
				)
			)
			.limit(1);
		if (winner[0]) {
			if (winner[0].fingerprint !== fp)
				throw new ConflictError('idempotency key reused with different payload');
			return JSON.parse(winner[0].resultJson) as ItemRow;
		}
		throw err;
	}
	await audit(db, tenant, 'item.create', 'item', result.id);
	return result;
}

/**
 * Conditional transition (atomic claim): the guard — tenant, expected
 * status, expected version — lives inside the single UPDATE. Two
 * simultaneous transitions: exactly one changes the row.
 */
async function transitionItemImpl(
	db: Db,
	tenant: Tenant,
	input: { id: string; to: ItemStatus; expectedVersion: number }
): Promise<ItemRow> {
	requirePermission(tenant, 'items:transition');
	const current = await db
		.select()
		.from(s.item)
		.where(and(eq(s.item.id, input.id), eq(s.item.organizationId, tenant.organizationId)))
		.limit(1);
	if (!current[0]) throw new NotFoundError('item not found');
	if (!canTransition(current[0].status as ItemStatus, input.to)) {
		// A racing winner may have already moved it; report stale, not invalid,
		// when the version moved under us.
		if (current[0].version !== input.expectedVersion)
			throw new StaleError('item changed concurrently');
		throw new InvalidError(`cannot move ${current[0].status} -> ${input.to}`);
	}
	const updated = await db
		.update(s.item)
		.set({ status: input.to, version: input.expectedVersion + 1, updatedAt: new Date() })
		.where(
			and(
				eq(s.item.id, input.id),
				eq(s.item.organizationId, tenant.organizationId),
				eq(s.item.status, current[0].status),
				eq(s.item.version, input.expectedVersion)
			)
		)
		.returning();
	if (!updated[0]) throw new StaleError('item changed concurrently');
	await audit(db, tenant, `item.transition.${input.to}`, 'item', input.id);
	return toRow(updated[0]);
}

async function listMembersImpl(db: Db, tenant: Tenant) {
	requirePermission(tenant, 'members:read');
	return db
		.select({
			userId: s.membership.userId,
			role: s.membership.role,
			name: s.user.name,
			email: s.user.email,
			createdAt: s.membership.createdAt
		})
		.from(s.membership)
		.innerJoin(s.user, eq(s.user.id, s.membership.userId))
		.where(eq(s.membership.organizationId, tenant.organizationId))
		.limit(500)
		.then((rows) => rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
}

/* Effect-typed service API (the public surface; *Impl stays private). */
export const listItems = (db: Db, tenant: Tenant) => toEffect(() => listItemsImpl(db, tenant));
export const createItem = (
	db: Db,
	tenant: Tenant,
	input: { title: string; idempotencyKey: string }
) =>
	Effect.gen(function* () {
		yield* Effect.try({
			try: () => requirePermission(tenant, 'items:write'),
			catch: (err) => err as ServiceFailure
		});
		return yield* toEffect(() => createItemImpl(db, tenant, input));
	});
export const transitionItem = (
	db: Db,
	tenant: Tenant,
	input: { id: string; to: ItemStatus; expectedVersion: number }
) => toEffect(() => transitionItemImpl(db, tenant, input));
export const listMembers = (db: Db, tenant: Tenant) => toEffect(() => listMembersImpl(db, tenant));
