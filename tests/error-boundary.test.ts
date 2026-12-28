/**
 * Error boundary + booking classification + atomic audit:
 * - domain errors pass to the client untouched;
 * - infra/DB failures become a generic INTERNAL (logged with requestId),
 *   raw driver text never reaches the client;
 * - booking 409 only for the proven slot unique violation, every other
 *   batch failure is operational;
 * - booking.create audit row rides the same batch (all land or none).
 */
import { describe, expect, it } from 'vite-plus/test';
import { Effect } from 'effect';
import { eq, sql } from 'drizzle-orm';
import { createInMemoryDb, seedUser } from './helpers/in-memory-db';
import type { Db } from '../src/lib/server/db';
import * as schema from '../src/lib/server/db/schema';
import { ConflictError, InternalError } from '../src/lib/domain/errors';
import { toEffect, type Tenant } from '../src/lib/server/services/tenant';
import { createOrganization } from '../src/lib/server/services/org';
import { createBooking, isBookingSlotConflict } from '../src/lib/server/services/examples/booking';
import { createManualPayment } from '../src/lib/server/services/manual-payments';
import { createApi } from '../src/lib/server/api/app';
import { setObservabilitySink } from '../src/lib/server/observability';

const run = <T, E>(e: Effect.Effect<T, E>) => Effect.runPromise(e);
const SECRET_DB_TEXT = 'SQLITE_ERROR: no such table: organization (host=db.internal)';

async function seededTenant(db: Db, userId: string): Promise<Tenant> {
	await seedUser(db, userId);
	return run(createOrganization(db, userId, `Org ${userId}`));
}

describe('toEffect: domain passes, infra becomes generic INTERNAL', () => {
	it('domain error passes through with code and message intact', async () => {
		const domain = new ConflictError('slot already booked');
		await expect(
			run(
				toEffect(async () => {
					throw domain;
				})
			)
		).rejects.toBe(domain);
	});

	it('DB/driver error becomes InternalError: generic message, cause kept server-side', async () => {
		const driver = new Error(SECRET_DB_TEXT);
		const err = await run(
			toEffect(async () => {
				throw driver;
			})
		).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(InternalError);
		expect(err).toMatchObject({ code: 'internal', message: 'internal error' });
		expect((err as Error).message).not.toContain('organization');
		expect((err as Error).message).not.toContain('db.internal');
		expect((err as InternalError).cause).toBe(driver);
	});

	it('non-Error throwables are internal too, never invalid', async () => {
		await expect(
			run(
				toEffect(async () => {
					// eslint-disable-next-line no-throw-literal
					throw 'boom-string';
				})
			)
		).rejects.toMatchObject({ code: 'internal', message: 'internal error' });
	});
});

describe('isBookingSlotConflict: 409 only for the proven slot unique', () => {
	it('accepts libSQL batch shape, D1 shape, cause chain, and index name', () => {
		expect(
			isBookingSlotConflict(
				new Error(
					'SQLITE_CONSTRAINT: SQLITE_CONSTRAINT: UNIQUE constraint failed: booking.organization_id, booking.provider_id, booking.starts_at'
				)
			)
		).toBe(true);
		expect(
			isBookingSlotConflict(
				new Error(
					'UNIQUE constraint failed: booking.starts_at, booking.provider_id, booking.organization_id'
				)
			)
		).toBe(true);
		const wrapped = new Error('batch failed', {
			cause: Object.assign(
				new Error(
					'UNIQUE constraint failed: booking.organization_id, booking.provider_id, booking.starts_at'
				),
				{ code: 'SQLITE_CONSTRAINT_UNIQUE' }
			)
		});
		expect(isBookingSlotConflict(wrapped)).toBe(true);
		expect(
			isBookingSlotConflict(new Error("UNIQUE constraint failed: index 'booking_slot_claim_uq'"))
		).toBe(true);
	});

	it('rejects other uniques and every operational failure', () => {
		const negatives = [
			'UNIQUE constraint failed: booking.id',
			'UNIQUE constraint failed: outbox.id',
			'UNIQUE constraint failed: audit_log.id',
			'UNIQUE constraint failed: booking.organization_id',
			'UNIQUE constraint failed: booking.organization_id, booking.provider_id, booking.starts_at, booking.id',
			'FOREIGN KEY constraint failed',
			'NOT NULL constraint failed: booking.customer_name',
			'SQLITE_ERROR: no such table: audit_log',
			'SQLITE_BUSY: database is locked',
			'fetch failed: connection reset'
		];
		for (const message of negatives) {
			expect(isBookingSlotConflict(new Error(message)), message).toBe(false);
		}
		// A unique code alone, without proven columns/index, is not a conflict.
		expect(
			isBookingSlotConflict(
				Object.assign(new Error('constraint failed'), { code: 'SQLITE_CONSTRAINT_UNIQUE' })
			)
		).toBe(false);
		expect(isBookingSlotConflict(null)).toBe(false);
		expect(isBookingSlotConflict('UNIQUE constraint failed: booking.organization_id')).toBe(false);
	});
});

describe('booking batch: atomic audit + classification (real DB)', () => {
	it('winner lands booking+outbox+audit together; slot loser is 409 and lands nothing', async () => {
		const db = await createInMemoryDb();
		const tenant = await seededTenant(db, 'bk-owner');
		const input = {
			customerName: 'Mona',
			phone: '01012345678',
			startsAt: '2027-02-01T08:00:00.000Z'
		};
		const booking = await run(createBooking(db, tenant, input));
		const audits = await db
			.select()
			.from(schema.auditLog)
			.where(eq(schema.auditLog.action, 'booking.create'));
		expect(audits).toHaveLength(1);
		expect(audits[0]).toMatchObject({
			organizationId: tenant.organizationId,
			actorId: tenant.userId,
			entity: 'booking',
			entityId: booking.id
		});

		await expect(run(createBooking(db, tenant, input))).rejects.toMatchObject({
			code: 'conflict',
			message: 'slot already booked'
		});
		// Loser's whole batch rolled back: no second booking/outbox/audit.
		expect(await db.select().from(schema.booking)).toHaveLength(1);
		expect(
			await db.select().from(schema.outbox).where(eq(schema.outbox.type, 'whatsapp.reminder'))
		).toHaveLength(1);
		expect(
			await db.select().from(schema.auditLog).where(eq(schema.auditLog.action, 'booking.create'))
		).toHaveLength(1);
	});

	it('audit insert failure rolls the booking back and is INTERNAL, not 409', async () => {
		const db = await createInMemoryDb();
		const tenant = await seededTenant(db, 'bk-owner-2');
		await db.run(sql.raw('DROP TABLE audit_log'));
		const err = await run(
			createBooking(db, tenant, {
				customerName: 'Sara',
				phone: '01098765432',
				startsAt: '2027-02-02T08:00:00.000Z'
			})
		).catch((e: unknown) => e);
		expect(err).toMatchObject({ code: 'internal', message: 'internal error' });
		expect((err as Error).message).not.toContain('audit_log');
		// Atomicity: the booking and its reminder never landed without audit.
		expect(await db.select().from(schema.booking)).toHaveLength(0);
		expect(
			await db.select().from(schema.outbox).where(eq(schema.outbox.type, 'whatsapp.reminder'))
		).toHaveLength(0);
	});
});

describe('manual payment: infra failure is INTERNAL, not a retryable conflict', () => {
	it('missing table surfaces generic internal, no driver text', async () => {
		const db = await createInMemoryDb();
		const tenant = await seededTenant(db, 'pay-owner');
		await db.run(sql.raw('DROP TABLE manual_payment'));
		const err = await run(
			createManualPayment(db, tenant, { purpose: 'plan', amountPiasters: 400000 })
		).catch((e: unknown) => e);
		expect(err).toMatchObject({ code: 'internal', message: 'internal error' });
		expect((err as Error).message).not.toContain('manual_payment');
	});
});

describe('API boundary: generic INTERNAL + log with requestId, domain passes', () => {
	it('oRPC infra failure: 500 generic body, logged with the request id', async () => {
		const brokenDb = {
			select: () => ({
				from: () => ({
					where: () => ({
						limit: async () => {
							throw new Error(SECRET_DB_TEXT);
						}
					})
				})
			})
		} as unknown as Db;
		const events: Array<Record<string, unknown>> = [];
		setObservabilitySink((e) => events.push(e));
		try {
			const api = createApi({ db: brokenDb });
			const res = await api.request('/api/rpc/publicTenant/get', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'x-request-id': 'req-boundary-1234' },
				body: JSON.stringify({ json: { slug: 'whatever' } })
			});
			expect(res.status).toBe(500);
			expect(res.headers.get('x-request-id')).toBe('req-boundary-1234');
			const text = await res.text();
			expect(text).not.toContain('no such table');
			expect(text).not.toContain('db.internal');
			expect(text).toContain('internal error');
		} finally {
			setObservabilitySink(null);
		}
		const logged = events.find((e) => e.event === 'rpc.internal_error');
		expect(logged).toBeTruthy();
		expect(logged?.request_id).toBe('req-boundary-1234');
		// The raw cause is in the server log only.
		expect(JSON.stringify(logged)).toContain('no such table');
	});

	it('oRPC domain failure passes through (404 tenant not found)', async () => {
		const db = await createInMemoryDb();
		const api = createApi({ db });
		const res = await api.request('/api/rpc/publicTenant/get', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ json: { slug: 'no-such-org' } })
		});
		expect(res.status).toBe(404);
		expect(await res.text()).toContain('tenant not found');
	});

	it('Hono route infra failure: generic 500, no driver text', async () => {
		const brokenDb = {
			all: async () => {
				throw new Error(SECRET_DB_TEXT);
			}
		} as unknown as Db;
		const events: Array<Record<string, unknown>> = [];
		setObservabilitySink((e) => events.push(e));
		try {
			const api = createApi({
				db: brokenDb,
				env: { BETTER_AUTH_SECRET: 'test-cron-secret-0123456789' }
			});
			const res = await api.request('/api/internal/outbox-drain', {
				method: 'POST',
				headers: {
					'x-sahlkit-cron': 'test-cron-secret-0123456789',
					'x-request-id': 'req-hono-1234'
				}
			});
			expect(res.status).toBe(500);
			const text = await res.text();
			expect(text).toContain('internal_error');
			expect(text).not.toContain('no such table');
			expect(text).not.toContain('db.internal');
		} finally {
			setObservabilitySink(null);
		}
		const logged = events.find((e) => e.event === 'http.internal_error');
		expect(logged?.request_id).toBe('req-hono-1234');
	});
});
