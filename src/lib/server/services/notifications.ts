import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { audit, requirePermission, toEffect, type Tenant } from './tenant';
import { NotFoundError } from '../../domain/errors';

/**
 * Notifications, 3 layers:
 *  1. DB inbox (`notification`) — source of truth, dedupe_key idempotent.
 *  2. svelte-sonner toast on the client when unread count rises.
 *  3. Outbox email, drained with atomic claim/lease (services/outbox.ts).
 * Preferences gate layers 1 and 3 independently.
 */
export interface NotifyInput {
	organizationId: string;
	userId: string;
	type: string;
	title: string;
	body?: string;
	href?: string;
	dedupeKey?: string;
	emailTo?: string;
}

export async function notify(db: Db, input: NotifyInput): Promise<void> {
	const prefs = await db
		.select()
		.from(s.notificationPreference)
		.where(eq(s.notificationPreference.userId, input.userId))
		.limit(1);
	const inApp = prefs[0]?.inAppEnabled ?? true;
	const email = prefs[0]?.emailEnabled ?? true;
	const now = new Date();
	if (inApp) {
		await db
			.insert(s.notification)
			.values({
				id: crypto.randomUUID(),
				organizationId: input.organizationId,
				userId: input.userId,
				type: input.type,
				title: input.title,
				body: input.body ?? '',
				href: input.href ?? null,
				dedupeKey: input.dedupeKey ?? null,
				createdAt: now
			})
			.onConflictDoNothing();
	}
	if (email && input.emailTo) {
		await db.insert(s.outbox).values({
			id: crypto.randomUUID(),
			organizationId: input.organizationId,
			type: 'email.notification',
			payloadJson: JSON.stringify({
				to: input.emailTo,
				subject: `SahlKit — ${input.title}`,
				body: input.body ?? input.title,
				href: input.href ?? null
			}),
			status: 'pending',
			attempts: 0,
			createdAt: now
		});
	}
}

async function listNotificationsImpl(db: Db, tenant: Tenant, limit = 50) {
	const rows = await db
		.select()
		.from(s.notification)
		.where(eq(s.notification.userId, tenant.userId))
		.orderBy(desc(s.notification.createdAt))
		.limit(Math.min(limit, 100));
	const unread = await db
		.select({ n: sql<number>`count(*)` })
		.from(s.notification)
		.where(and(eq(s.notification.userId, tenant.userId), isNull(s.notification.readAt)));
	return {
		unread: Number(unread[0]?.n ?? 0),
		notifications: rows.map((r) => ({
			id: r.id,
			type: r.type,
			title: r.title,
			body: r.body,
			href: r.href,
			read: r.readAt !== null,
			createdAt: r.createdAt.toISOString()
		}))
	};
}

/** Conditional claim: only the request that flips read_at counts/audits. */
async function markReadImpl(db: Db, tenant: Tenant, id: string) {
	const updated = await db
		.update(s.notification)
		.set({ readAt: new Date() })
		.where(
			and(
				eq(s.notification.id, id),
				eq(s.notification.userId, tenant.userId),
				isNull(s.notification.readAt)
			)
		)
		.returning({ id: s.notification.id });
	if (!updated[0]) {
		const exists = await db
			.select({ id: s.notification.id })
			.from(s.notification)
			.where(and(eq(s.notification.id, id), eq(s.notification.userId, tenant.userId)))
			.limit(1);
		if (!exists[0]) throw new NotFoundError('notification not found');
		return { id, alreadyRead: true };
	}
	return { id, alreadyRead: false };
}

async function markAllReadImpl(db: Db, tenant: Tenant) {
	const updated = await db
		.update(s.notification)
		.set({ readAt: new Date() })
		.where(and(eq(s.notification.userId, tenant.userId), isNull(s.notification.readAt)))
		.returning({ id: s.notification.id });
	return { marked: updated.length };
}

async function getPreferencesImpl(db: Db, tenant: Tenant) {
	const rows = await db
		.select()
		.from(s.notificationPreference)
		.where(eq(s.notificationPreference.userId, tenant.userId))
		.limit(1);
	return {
		inAppEnabled: rows[0]?.inAppEnabled ?? true,
		emailEnabled: rows[0]?.emailEnabled ?? true
	};
}

async function setPreferencesImpl(
	db: Db,
	tenant: Tenant,
	input: { inAppEnabled: boolean; emailEnabled: boolean }
) {
	await db
		.insert(s.notificationPreference)
		.values({ userId: tenant.userId, ...input, updatedAt: new Date() })
		.onConflictDoUpdate({
			target: s.notificationPreference.userId,
			set: { ...input, updatedAt: new Date() }
		});
	await audit(db, tenant, 'notification.preferences', 'user', tenant.userId);
	return input;
}

export const listNotifications = (db: Db, tenant: Tenant) =>
	toEffect(() => listNotificationsImpl(db, tenant));
export const markNotificationRead = (db: Db, tenant: Tenant, id: string) =>
	toEffect(() => markReadImpl(db, tenant, id));
export const markAllNotificationsRead = (db: Db, tenant: Tenant) =>
	toEffect(() => markAllReadImpl(db, tenant));
export const getNotificationPreferences = (db: Db, tenant: Tenant) =>
	toEffect(() => getPreferencesImpl(db, tenant));
export const setNotificationPreferences = (
	db: Db,
	tenant: Tenant,
	input: { inAppEnabled: boolean; emailEnabled: boolean }
) => toEffect(() => setPreferencesImpl(db, tenant, input));
export { requirePermission };
