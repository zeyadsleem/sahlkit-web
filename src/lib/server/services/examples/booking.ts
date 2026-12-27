/**
 * EXAMPLE (deletable, docs/examples.md): booking with atomic slot claim.
 * Lessons merged from Mawid/Noor: the guard is a partial unique index in
 * SQL, cancel is a conditional claim, the reminder rides the outbox, and
 * slots are tenant-timezone wall clock stored as UTC.
 */
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { Effect } from 'effect';
import type { Db } from '../../db';
import * as s from '../../db/schema';
import { ConflictError, InvalidError, NotFoundError, StaleError } from '../../../domain/errors';
import { bookingMachine, type BookingStatus } from '../../../domain/state-machine';
import { generateSlots, isValidTimezone, labelInTimezone } from '../../../domain/time-slots';
import { normalizePhone, renderWhatsappTemplate, whatsappLink } from '../../../domain/whatsapp';
import { audit, auditRow, requirePermission, toEffect, type Tenant } from '../tenant';
import { isUniqueViolation } from '../db-errors';

export interface BookingRow {
	id: string;
	customerName: string;
	phone: string;
	serviceName: string;
	startsAt: string;
	endsAt: string;
	timezone: string;
	status: BookingStatus;
	version: number;
	whatsappLink: string | null;
}

/** 409 is reserved for the proven slot-claim unique violation
 * (booking_slot_claim_uq on organization_id+starts_at). Every other
 * batch failure — PK/FK/NOT NULL, missing table, dead DB — is an
 * operational error and surfaces as INTERNAL, never as a conflict. */
export function isBookingSlotConflict(err: unknown): boolean {
	return isUniqueViolation(err, {
		columns: [['booking.organization_id', 'booking.provider_id', 'booking.starts_at']],
		indexNames: ['booking_slot_claim_uq']
	});
}

const toRow = (r: typeof s.booking.$inferSelect, orgName: string): BookingRow => ({
	id: r.id,
	customerName: r.customerName,
	phone: r.phone,
	serviceName: r.serviceName,
	startsAt: r.startsAt.toISOString(),
	endsAt: r.endsAt.toISOString(),
	timezone: r.timezone,
	status: r.status as BookingStatus,
	version: r.version,
	whatsappLink: whatsappLink(
		r.phone,
		renderWhatsappTemplate('booking_confirmed', 'ar', {
			name: r.customerName,
			org: orgName,
			service: r.serviceName,
			when: `${r.startsAt.toISOString().slice(0, 10)} ${labelInTimezone(r.startsAt, r.timezone)}`
		})
	)
});

export function listSlots(input: {
	date: string;
	timezone: string;
	open?: string;
	close?: string;
	stepMinutes?: number;
}) {
	if (!isValidTimezone(input.timezone)) throw new InvalidError('invalid timezone');
	if (Number.isNaN(Date.parse(`${input.date}T00:00:00Z`))) throw new InvalidError('invalid date');
	return generateSlots({
		date: input.date,
		timezone: input.timezone,
		open: input.open ?? '10:00',
		close: input.close ?? '18:00',
		stepMinutes: input.stepMinutes ?? 30
	});
}

async function createBookingImpl(
	db: Db,
	tenant: Tenant,
	input: {
		customerName: string;
		phone: string;
		serviceName?: string;
		startsAt: string;
		durationMinutes?: number;
		timezone?: string;
	}
): Promise<BookingRow> {
	requirePermission(tenant, 'bookings:write');
	const phone = normalizePhone(input.phone);
	if (!phone) throw new InvalidError('invalid phone number');
	const timezone = input.timezone ?? 'Africa/Cairo';
	if (!isValidTimezone(timezone)) throw new InvalidError('invalid timezone');
	const startsAt = new Date(input.startsAt);
	if (Number.isNaN(startsAt.getTime())) throw new InvalidError('invalid startsAt');
	const endsAt = new Date(startsAt.getTime() + (input.durationMinutes ?? 30) * 60_000);
	const now = new Date();
	const row = {
		id: crypto.randomUUID(),
		organizationId: tenant.organizationId,
		customerId: null,
		customerName: input.customerName,
		phone,
		serviceName: input.serviceName ?? '',
		providerId: '', // org-level claim (public booking uses a real provider id)
		startsAt,
		endsAt,
		timezone,
		status: 'confirmed',
		version: 1,
		createdAt: now,
		updatedAt: now
	};
	try {
		// Booking + reminder outbox row + audit row in ONE batch: all land
		// or none do (batch is transactional on D1/libSQL), so a booking
		// can never exist without its audit trail or vice versa. The
		// partial unique index booking_slot_claim_uq is the atomic slot
		// claim: the loser of a simultaneous double-booking gets the
		// proven slot unique violation → 409; any other failure is
		// operational and propagates as INTERNAL (see isBookingSlotConflict).
		await db.batch([
			db.insert(s.booking).values(row),
			db.insert(s.outbox).values({
				id: crypto.randomUUID(),
				organizationId: tenant.organizationId,
				type: 'whatsapp.reminder',
				payloadJson: JSON.stringify({
					bookingId: row.id,
					phone,
					template: 'booking_reminder',
					link: whatsappLink(
						phone,
						renderWhatsappTemplate('booking_reminder', 'ar', {
							name: input.customerName,
							org: tenant.organizationName,
							when: `${startsAt.toISOString().slice(0, 10)} ${labelInTimezone(startsAt, timezone)}`
						})
					)
				}),
				status: 'pending',
				attempts: 0,
				// Reminder becomes drainable 2h before the slot.
				nextAttemptAt: new Date(startsAt.getTime() - 2 * 60 * 60_000),
				createdAt: now
			}),
			db.insert(s.auditLog).values(auditRow(tenant, 'booking.create', 'booking', row.id, now))
		]);
	} catch (err) {
		if (isBookingSlotConflict(err)) throw new ConflictError('slot already booked');
		throw err;
	}
	return toRow(row as typeof s.booking.$inferSelect, tenant.organizationName);
}

/** Conditional transition: status+version guard inside the UPDATE. */
async function transitionBookingImpl(
	db: Db,
	tenant: Tenant,
	input: { id: string; to: BookingStatus; expectedVersion: number }
): Promise<BookingRow> {
	requirePermission(tenant, 'bookings:write');
	const current = await db
		.select()
		.from(s.booking)
		.where(and(eq(s.booking.id, input.id), eq(s.booking.organizationId, tenant.organizationId)))
		.limit(1);
	if (!current[0]) throw new NotFoundError('booking not found');
	if (!bookingMachine.can(current[0].status as BookingStatus, input.to)) {
		if (current[0].version !== input.expectedVersion)
			throw new StaleError('booking changed concurrently');
		throw new InvalidError(`cannot move ${current[0].status} -> ${input.to}`);
	}
	const updated = await db
		.update(s.booking)
		.set({ status: input.to, version: input.expectedVersion + 1, updatedAt: new Date() })
		.where(
			and(
				eq(s.booking.id, input.id),
				eq(s.booking.organizationId, tenant.organizationId),
				eq(s.booking.status, current[0].status),
				eq(s.booking.version, input.expectedVersion)
			)
		)
		.returning();
	if (!updated[0]) throw new StaleError('booking changed concurrently');
	await audit(db, tenant, `booking.${input.to}`, 'booking', input.id);
	return toRow(updated[0], tenant.organizationName);
}

async function listBookingsImpl(db: Db, tenant: Tenant, day?: string): Promise<BookingRow[]> {
	requirePermission(tenant, 'bookings:read');
	const where = day
		? and(
				eq(s.booking.organizationId, tenant.organizationId),
				gte(s.booking.startsAt, new Date(`${day}T00:00:00Z`)),
				lte(s.booking.startsAt, new Date(`${day}T23:59:59Z`))
			)
		: eq(s.booking.organizationId, tenant.organizationId);
	const rows = await db
		.select()
		.from(s.booking)
		.where(where)
		.orderBy(asc(s.booking.startsAt))
		.limit(500);
	return rows.map((r) => toRow(r, tenant.organizationName));
}

export const createBooking = (
	db: Db,
	tenant: Tenant,
	input: Parameters<typeof createBookingImpl>[2]
) =>
	Effect.gen(function* () {
		yield* Effect.try({
			try: () => requirePermission(tenant, 'bookings:write'),
			catch: (err) => err as never
		});
		return yield* toEffect(() => createBookingImpl(db, tenant, input));
	});
export const transitionBooking = (
	db: Db,
	tenant: Tenant,
	input: Parameters<typeof transitionBookingImpl>[2]
) => toEffect(() => transitionBookingImpl(db, tenant, input));
export const listBookings = (db: Db, tenant: Tenant, day?: string) =>
	toEffect(() => listBookingsImpl(db, tenant, day));
