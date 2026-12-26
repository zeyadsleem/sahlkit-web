/**
 * Light CRM (core): customers keyed by phone per org, Arabic instant
 * search, WhatsApp link per customer, last-contact tracking. Upsert is
 * conflict-targeted on (organization_id, phone) — simultaneous upserts of
 * the same phone converge to one row.
 */
import { and, desc, eq, sql } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { InvalidError, NotFoundError, StaleError } from '../../domain/errors';
import { matchesSearch } from '../../domain/search';
import { normalizePhone, whatsappLink } from '../../domain/whatsapp';
import { audit, requirePermission, toEffect, type Tenant } from './tenant';

export interface CustomerRow {
	id: string;
	name: string;
	phone: string | null;
	email: string | null;
	notes: string;
	tags: string;
	version: number;
	lastContactAt: string | null;
	whatsappLink: string | null;
	createdAt: string;
}

const toRow = (r: typeof s.customer.$inferSelect): CustomerRow => ({
	id: r.id,
	name: r.name,
	phone: r.phone,
	email: r.email,
	notes: r.notes,
	tags: r.tags,
	version: r.version,
	lastContactAt: r.lastContactAt?.toISOString() ?? null,
	whatsappLink: r.phone ? whatsappLink(r.phone, `أهلًا ${r.name}`) : null,
	createdAt: r.createdAt.toISOString()
});

async function listCustomersImpl(db: Db, tenant: Tenant, query = ''): Promise<CustomerRow[]> {
	requirePermission(tenant, 'crm:read');
	const rows = await db
		.select()
		.from(s.customer)
		.where(eq(s.customer.organizationId, tenant.organizationId))
		.orderBy(desc(s.customer.createdAt))
		.limit(1000);
	return rows
		.filter((r) => matchesSearch(`${r.name} ${r.phone ?? ''} ${r.tags}`, query))
		.map(toRow);
}

async function upsertCustomerImpl(
	db: Db,
	tenant: Tenant,
	input: { name: string; phone?: string; email?: string; notes?: string; tags?: string }
): Promise<CustomerRow> {
	requirePermission(tenant, 'crm:write');
	const phone = input.phone ? normalizePhone(input.phone) : null;
	if (input.phone && !phone) throw new InvalidError('invalid phone number');
	const now = new Date();
	const values = {
		id: crypto.randomUUID(),
		organizationId: tenant.organizationId,
		name: input.name,
		phone,
		email: input.email ?? null,
		notes: input.notes ?? '',
		tags: input.tags ?? '',
		version: 1,
		lastContactAt: now,
		createdAt: now,
		updatedAt: now
	};
	const rows = phone
		? await db
				.insert(s.customer)
				.values(values)
				.onConflictDoUpdate({
					target: [s.customer.organizationId, s.customer.phone],
					set: {
						name: input.name,
						email: values.email,
						notes: values.notes,
						tags: values.tags,
						version: sql`${s.customer.version} + 1`,
						lastContactAt: now,
						updatedAt: now
					}
				})
				.returning()
		: await db.insert(s.customer).values(values).returning();
	await audit(db, tenant, 'customer.upsert', 'customer', rows[0].id);
	return toRow(rows[0]);
}

/** Conditional note/contact update with version CAS. */
async function touchCustomerImpl(
	db: Db,
	tenant: Tenant,
	input: { id: string; expectedVersion: number; notes?: string }
): Promise<CustomerRow> {
	requirePermission(tenant, 'crm:write');
	const now = new Date();
	const updated = await db
		.update(s.customer)
		.set({
			notes: input.notes ?? sql`${s.customer.notes}`,
			version: input.expectedVersion + 1,
			lastContactAt: now,
			updatedAt: now
		})
		.where(
			and(
				eq(s.customer.id, input.id),
				eq(s.customer.organizationId, tenant.organizationId),
				eq(s.customer.version, input.expectedVersion)
			)
		)
		.returning();
	if (!updated[0]) {
		const exists = await db
			.select({ id: s.customer.id })
			.from(s.customer)
			.where(and(eq(s.customer.id, input.id), eq(s.customer.organizationId, tenant.organizationId)))
			.limit(1);
		if (!exists[0]) throw new NotFoundError('customer not found');
		throw new StaleError('customer changed concurrently');
	}
	return toRow(updated[0]);
}

export const listCustomers = (db: Db, tenant: Tenant, query = '') =>
	toEffect(() => listCustomersImpl(db, tenant, query));
export const upsertCustomer = (
	db: Db,
	tenant: Tenant,
	input: Parameters<typeof upsertCustomerImpl>[2]
) => toEffect(() => upsertCustomerImpl(db, tenant, input));
export const touchCustomer = (
	db: Db,
	tenant: Tenant,
	input: Parameters<typeof touchCustomerImpl>[2]
) => toEffect(() => touchCustomerImpl(db, tenant, input));
