import { eq } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { Effect } from 'effect';
import { can, type Permission, type Role } from '../../domain/rbac';
import {
	ForbiddenError,
	InvalidError,
	ServiceError,
	type ServiceFailure
} from '../../domain/errors';

export { ServiceError, ForbiddenError, type ServiceFailure };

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

export async function audit(
	db: Db,
	tenant: Tenant,
	action: string,
	entity: string,
	entityId: string
) {
	await db.insert(s.auditLog).values({
		id: crypto.randomUUID(),
		organizationId: tenant.organizationId,
		actorId: tenant.userId,
		action,
		entity,
		entityId,
		createdAt: new Date()
	});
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
		catch: (err): ServiceFailure =>
			err instanceof ServiceError
				? (err as ServiceFailure)
				: new InvalidError(err instanceof Error ? err.message : 'unknown error')
	});
}
export const resolveTenantEffect = (db: Db, userId: string) =>
	toEffect(() => resolveTenant(db, userId));
export const requirePermissionEffect = (tenant: Tenant, permission: Permission) =>
	Effect.try({
		try: () => requirePermission(tenant, permission),
		catch: (err) => err as ServiceFailure
	});
