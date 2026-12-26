import { eq } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { Effect } from 'effect';
import { can, type Permission, type Role } from '../../domain/rbac';
import {
	ForbiddenError,
	InternalError,
	ServiceError,
	type ServiceFailure
} from '../../domain/errors';

export { ServiceError, ForbiddenError, InternalError, type ServiceFailure };

export interface Tenant {
	userId: string;
	organizationId: string;
	organizationName: string;
	organizationSlug: string;
	role: Role;
}

/** Tenant is resolved from the session user id only — never client input. */
export async function resolveTenant(db: Db, userId: string): Promise<Tenant | null> {
	const rows = await db
		.select({
			organizationId: s.membership.organizationId,
			role: s.membership.role,
			organizationName: s.organization.name,
			organizationSlug: s.organization.slug
		})
		.from(s.membership)
		.innerJoin(s.organization, eq(s.organization.id, s.membership.organizationId))
		.where(eq(s.membership.userId, userId))
		.limit(1);
	if (!rows[0]) return null;
	return { userId, ...rows[0], role: rows[0].role as Role };
}

export function requirePermission(tenant: Tenant, permission: Permission) {
	if (!can(tenant.role, permission)) {
		throw new ForbiddenError(`role ${tenant.role} lacks ${permission}`);
	}
}

/** Audit row values, so callers can put the audit insert inside the same
 * db.batch as the mutation it records (atomic: both land or neither). */
export function auditRow(
	tenant: Tenant,
	action: string,
	entity: string,
	entityId: string,
	createdAt = new Date()
) {
	return {
		id: crypto.randomUUID(),
		organizationId: tenant.organizationId,
		actorId: tenant.userId,
		action,
		entity,
		entityId,
		createdAt
	};
}

export async function audit(
	db: Db,
	tenant: Tenant,
	action: string,
	entity: string,
	entityId: string
) {
	await db.insert(s.auditLog).values(auditRow(tenant, action, entity, entityId));
}

/**
 * Effect TS is the service/domain layer's effect system (decision 2026-12-25):
 * services return Effect<T, ServiceError>, composed with Effect.gen/pipe and
 * run once at the boundary (oRPC router / page load). Zod/oRPC stay at the
 * edges — Effect never leaks into the contract or the client bundle.
 */
export function toEffect<T>(run: () => Promise<T>): Effect.Effect<T, ServiceFailure> {
	return Effect.tryPromise({
		try: run,
		// Domain errors pass through untouched; anything else is infra
		// (DB/driver/network) and becomes a generic InternalError — the raw
		// message stays in `cause` for server-side logging, never the client.
		catch: (err): ServiceFailure =>
			err instanceof ServiceError ? (err as ServiceFailure) : new InternalError(err)
	});
}
export const resolveTenantEffect = (db: Db, userId: string) =>
	toEffect(() => resolveTenant(db, userId));
export const requirePermissionEffect = (tenant: Tenant, permission: Permission) =>
	Effect.try({
		try: () => requirePermission(tenant, permission),
		catch: (err) => err as ServiceFailure
	});
