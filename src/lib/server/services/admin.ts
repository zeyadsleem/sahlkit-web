import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import type { Permission } from '../../domain/rbac';
import type { ItemStatus } from '../../domain/items';
import { matchesSearch } from '../../domain/search';
import { audit, requirePermission, toEffect, type Tenant } from './tenant';
import { notify } from './notifications';

/**
 * Admin resource pattern: a thin `defineResource` over oRPC/Zod with an
 * allowlist of operations, RBAC permission, tenant injection from the
 * session and audit — the template's answer to Filament/react-admin
 * (both React-only) without importing React.
 */
export interface ResourceDef<Row> {
	name: string;
	permission: Permission;
	list: (db: Db, tenant: Tenant) => Promise<Row[]>;
	toCsvRow: (row: Row) => string[];
	csvHeader: string[];
}

export function defineResource<Row>(def: ResourceDef<Row>) {
	return {
		...def,
		async list(db: Db, tenant: Tenant): Promise<Row[]> {
			requirePermission(tenant, def.permission);
			return def.list(db, tenant);
		},
		async exportCsv(db: Db, tenant: Tenant): Promise<{ filename: string; csv: string }> {
			requirePermission(tenant, def.permission);
			const rows = await def.list(db, tenant);
			const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
			const csv = [def.csvHeader, ...rows.map(def.toCsvRow)]
				.map((r) => r.map(esc).join(','))
				.join('\r\n');
			await audit(db, tenant, `${def.name}.export`, def.name, tenant.organizationId);
			return { filename: `${def.name}.csv`, csv: `\uFEFF${csv}` };
		}
	};
}

export const itemsResource = defineResource({
	name: 'items',
	permission: 'admin:read' as Permission,
	csvHeader: ['id', 'title', 'status', 'version', 'created_at', 'updated_at'],
	toCsvRow: (r: typeof s.item.$inferSelect) => [
		r.id,
		r.title,
		r.status,
		String(r.version),
		r.createdAt.toISOString(),
		r.updatedAt.toISOString()
	],
	list: (db, tenant) =>
		db
			.select()
			.from(s.item)
			.where(eq(s.item.organizationId, tenant.organizationId))
			.orderBy(desc(s.item.createdAt))
			.limit(1000)
});

async function overviewImpl(db: Db, tenant: Tenant) {
	requirePermission(tenant, 'admin:read');
	const org = tenant.organizationId;
	const count = async (q: Promise<{ n: number }[]>) => Number((await q)[0]?.n ?? 0);
	const [
		itemsTotal,
		itemsActive,
		itemsDraft,
		itemsArchived,
		members,
		pendingInvites,
		outboxPending,
		outboxDead
	] = await Promise.all([
		count(
			db
				.select({ n: sql<number>`count(*)` })
				.from(s.item)
				.where(eq(s.item.organizationId, org))
		),
		count(
			db
				.select({ n: sql<number>`count(*)` })
				.from(s.item)
				.where(and(eq(s.item.organizationId, org), eq(s.item.status, 'active')))
		),
		count(
			db
				.select({ n: sql<number>`count(*)` })
				.from(s.item)
				.where(and(eq(s.item.organizationId, org), eq(s.item.status, 'draft')))
		),
		count(
			db
				.select({ n: sql<number>`count(*)` })
				.from(s.item)
				.where(and(eq(s.item.organizationId, org), eq(s.item.status, 'archived')))
		),
		count(
			db
				.select({ n: sql<number>`count(*)` })
				.from(s.membership)
				.where(eq(s.membership.organizationId, org))
		),
		count(
			db
				.select({ n: sql<number>`count(*)` })
				.from(s.invitation)
				.where(and(eq(s.invitation.organizationId, org), eq(s.invitation.status, 'pending')))
		),
		count(
			db
				.select({ n: sql<number>`count(*)` })
				.from(s.outbox)
				.where(
					and(
						eq(s.outbox.organizationId, org),
						inArray(s.outbox.status, ['pending', 'failed', 'sending'])
					)
				)
		),
		count(
			db
				.select({ n: sql<number>`count(*)` })
				.from(s.outbox)
				.where(and(eq(s.outbox.organizationId, org), eq(s.outbox.status, 'dead')))
		)
	]);

	// 14-day activity series from real rows (items created + audit events).
	const since = Date.now() - 14 * 24 * 60 * 60 * 1000;
	const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
	const days = Array.from({ length: 14 }, (_, i) => dayOf(since + (i + 1) * 86400000 - 1));
	const itemDays = await db
		.select({
			day: sql<string>`date(${s.item.createdAt} / 1000, 'unixepoch')`,
			n: sql<number>`count(*)`
		})
		.from(s.item)
		.where(and(eq(s.item.organizationId, org), sql`${s.item.createdAt} >= ${since}`))
		.groupBy(sql`date(${s.item.createdAt} / 1000, 'unixepoch')`);
	const auditDays = await db
		.select({
			day: sql<string>`date(${s.auditLog.createdAt} / 1000, 'unixepoch')`,
			n: sql<number>`count(*)`
		})
		.from(s.auditLog)
		.where(and(eq(s.auditLog.organizationId, org), sql`${s.auditLog.createdAt} >= ${since}`))
		.groupBy(sql`date(${s.auditLog.createdAt} / 1000, 'unixepoch')`);
	const byDay = (rows: { day: string; n: number }[]) =>
		new Map(rows.map((r) => [r.day, Number(r.n)]));
	const itemsByDay = byDay(itemDays);
	const auditByDay = byDay(auditDays);
	const series = days.map((day) => ({
		day,
		label: day.slice(5),
		items: itemsByDay.get(day) ?? 0,
		events: auditByDay.get(day) ?? 0
	}));

	const auditRows = await db
		.select({
			id: s.auditLog.id,
			action: s.auditLog.action,
			entity: s.auditLog.entity,
			entityId: s.auditLog.entityId,
			createdAt: s.auditLog.createdAt,
			actorName: s.user.name,
			actorEmail: s.user.email
		})
		.from(s.auditLog)
		.leftJoin(s.user, eq(s.user.id, s.auditLog.actorId))
		.where(eq(s.auditLog.organizationId, org))
		.orderBy(desc(s.auditLog.createdAt))
		.limit(30);

	return {
		kpis: {
			itemsTotal,
			itemsActive,
			itemsDraft,
			itemsArchived,
			members,
			pendingInvites,
			outboxPending,
			outboxDead
		},
		series,
		audit: auditRows.map((r) => ({
			id: r.id,
			action: r.action,
			entity: r.entity,
			entityId: r.entityId,
			actor: r.actorName ?? r.actorEmail ?? '—',
			createdAt: r.createdAt.toISOString()
		}))
	};
}

/**
 * Bulk transition: one conditional UPDATE for the whole set (tenant +
 * current-status guard inside SQL, version bumped atomically). Rows already
 * in the target state, archived rows (when activating) and other tenants'
 * rows are untouched; the returned count is what actually changed.
 */
async function bulkTransitionImpl(
	db: Db,
	tenant: Tenant,
	input: { ids: string[]; to: ItemStatus }
) {
	requirePermission(tenant, 'items:transition');
	if (!input.ids.length) return { changed: 0 };
	const updated = await db
		.update(s.item)
		.set({ status: input.to, version: sql`${s.item.version} + 1`, updatedAt: new Date() })
		.where(
			and(
				eq(s.item.organizationId, tenant.organizationId),
				inArray(s.item.id, input.ids.slice(0, 200)),
				ne(s.item.status, input.to),
				input.to === 'active' ? eq(s.item.status, 'draft') : undefined
			)
		)
		.returning({ id: s.item.id });
	if (updated.length) {
		await audit(
			db,
			tenant,
			`item.bulk.${input.to}`,
			'item',
			updated
				.map((r) => r.id)
				.join(',')
				.slice(0, 200)
		);
	}
	return { changed: updated.length };
}

/** Global search (Cmd+K): items + members + notifications, Arabic-aware. */
async function searchImpl(db: Db, tenant: Tenant, query: string) {
	requirePermission(tenant, 'items:read');
	const q = query.trim();
	if (q.length < 2) return { items: [], members: [], notifications: [] };
	const [items, members, notifications] = await Promise.all([
		db.select().from(s.item).where(eq(s.item.organizationId, tenant.organizationId)).limit(500),
		db
			.select({
				userId: s.membership.userId,
				role: s.membership.role,
				name: s.user.name,
				email: s.user.email
			})
			.from(s.membership)
			.innerJoin(s.user, eq(s.user.id, s.membership.userId))
			.where(eq(s.membership.organizationId, tenant.organizationId))
			.limit(500),
		db
			.select()
			.from(s.notification)
			.where(eq(s.notification.userId, tenant.userId))
			.orderBy(desc(s.notification.createdAt))
			.limit(200)
	]);
	return {
		items: items
			.filter((r) => matchesSearch(r.title, q))
			.slice(0, 8)
			.map((r) => ({ id: r.id, title: r.title, status: r.status })),
		members: members.filter((r) => matchesSearch(`${r.name} ${r.email}`, q)).slice(0, 8),
		notifications: notifications
			.filter((r) => matchesSearch(`${r.title} ${r.body}`, q))
			.slice(0, 8)
			.map((r) => ({ id: r.id, title: r.title, href: r.href }))
	};
}

export const adminOverview = (db: Db, tenant: Tenant) => toEffect(() => overviewImpl(db, tenant));
export const bulkTransitionItems = (
	db: Db,
	tenant: Tenant,
	input: { ids: string[]; to: ItemStatus }
) => toEffect(() => bulkTransitionImpl(db, tenant, input));
export const exportItemsCsv = (db: Db, tenant: Tenant) =>
	toEffect(() => itemsResource.exportCsv(db, tenant));
export const globalSearch = (db: Db, tenant: Tenant, query: string) =>
	toEffect(() => searchImpl(db, tenant, query));
export { notify };
