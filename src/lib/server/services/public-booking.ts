/**
 * Public (guest) booking by organization slug — the real server path
 * behind /book/[slug]. No account needed; the slug scopes the tenant.
 *
 * Concurrency (AGENTS.md): the slot claim is the partial unique index
 * booking_slot_claim_uq (organization_id, provider_id, starts_at)
 * WHERE status='confirmed' — two simultaneous guests for one provider
 * slot: exactly one INSERT lands, the loser gets a proven 409.
 * Idempotency: (organization_id, idempotency_key) unique; a replay with
 * the same key returns the original booking, never a second row.
 * Price/duration come from the server catalog, never the client.
 * Payment is NOT collected here: paid_piasters stays 0 until a real
 * payment path confirms money (PAYMENT_MODE=none today).
 */
import { and, eq, gte, lt } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { ConflictError, InvalidError, NotFoundError } from '../../domain/errors';
import { BOOKING_PROVIDERS, BOOKING_SERVICES, BOOKING_SLOTS } from '../../domain/booking-catalog';
import { dayKeyInTimezone, zonedTimeToUtc } from '../../domain/time-slots';
import { normalizePhone } from '../../domain/whatsapp';
import { isUniqueViolation } from './db-errors';
import { toEffect } from './tenant';

export interface PublicBooking {
	id: string;
	slug: string;
	serviceId: string;
	providerId: string;
	date: string;
	time: string;
	status: string;
	pricePiasters: number;
	paidPiasters: number;
	replayed: boolean;
}

async function orgBySlug(db: Db, slug: string) {
	const rows = await db
		.select()
		.from(s.organization)
		.where(and(eq(s.organization.slug, slug), eq(s.organization.publicEnabled, true)))
		.limit(1);
	if (!rows[0]) throw new NotFoundError('organization not found');
	return rows[0];
}

export const getPublicOrg = (db: Db, slug: string) =>
	toEffect(async () => {
		const org = await orgBySlug(db, slug);
		return { slug: org.slug, name: org.name, timezone: org.timezone };
	});

/** Taken wall-clock times for one provider on one tenant-local day. */
export const listTakenSlots = (
	db: Db,
	input: { slug: string; providerId: string; date: string }
) =>
	toEffect(async () => {
		const org = await orgBySlug(db, input.slug);
		if (!BOOKING_PROVIDERS.some((p) => p.id === input.providerId))
			throw new InvalidError('unknown provider');
		const from = zonedTimeToUtc(input.date, '00:00', org.timezone);
		const to = new Date(from.getTime() + 24 * 60 * 60_000);
		const rows = await db
			.select({ startsAt: s.booking.startsAt })
			.from(s.booking)
			.where(
				and(
					eq(s.booking.organizationId, org.id),
					eq(s.booking.providerId, input.providerId),
					eq(s.booking.status, 'confirmed'),
					gte(s.booking.startsAt, from),
					lt(s.booking.startsAt, to)
				)
			)
			.limit(100);
		const taken = new Set(rows.map((r) => r.startsAt.getTime()));
		return BOOKING_SLOTS.filter(
			(t) => taken.has(zonedTimeToUtc(input.date, t, org.timezone).getTime())
		);
	});

const toPublic = (
	r: typeof s.booking.$inferSelect,
	slug: string,
	replayed: boolean
): PublicBooking => ({
	id: r.id,
	slug,
	serviceId: r.serviceId ?? '',
	providerId: r.providerId ?? '',
	date: dayKeyInTimezone(r.startsAt, r.timezone),
	time: BOOKING_SLOTS.find(
		(t) => zonedTimeToUtc(dayKeyInTimezone(r.startsAt, r.timezone), t, r.timezone).getTime() === r.startsAt.getTime()
	) ?? '',
	status: r.status,
	pricePiasters: r.pricePiasters,
	paidPiasters: r.paidPiasters,
	replayed
});

async function createPublicBookingImpl(
	db: Db,
	input: {
		slug: string;
		serviceId: string;
		providerId: string;
		date: string;
		time: string;
		customerName: string;
		phone: string;
		idempotencyKey: string;
	}
): Promise<PublicBooking> {
	const org = await orgBySlug(db, input.slug);
	const service = BOOKING_SERVICES.find((x) => x.id === input.serviceId);
	if (!service) throw new InvalidError('unknown service');
	if (!BOOKING_PROVIDERS.some((p) => p.id === input.providerId))
		throw new InvalidError('unknown provider');
	if (!BOOKING_SLOTS.includes(input.time)) throw new InvalidError('unknown slot');
	if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new InvalidError('invalid date');
	const name = input.customerName.trim();
	if (name.length < 2 || name.length > 80) throw new InvalidError('invalid name');
	const phone = normalizePhone(input.phone);
	if (!phone) throw new InvalidError('invalid phone number');
	if (!/^[A-Za-z0-9-]{8,80}$/.test(input.idempotencyKey))
		throw new InvalidError('invalid idempotency key');
	const startsAt = zonedTimeToUtc(input.date, input.time, org.timezone);
	if (startsAt.getTime() <= Date.now()) throw new InvalidError('slot is in the past');
	// Idempotent replay: same key returns the original booking.
	const existing = await db
		.select()
		.from(s.booking)
		.where(
			and(
				eq(s.booking.organizationId, org.id),
				eq(s.booking.idempotencyKey, input.idempotencyKey)
			)
		)
		.limit(1);
	if (existing[0]) return toPublic(existing[0], org.slug, true);
	const now = new Date();
	const row = {
		id: crypto.randomUUID(),
		organizationId: org.id,
		customerId: null,
		customerName: name,
		phone,
		serviceName: service.id,
		serviceId: service.id,
		providerId: input.providerId,
		pricePiasters: service.pricePiasters,
		paidPiasters: 0,
		idempotencyKey: input.idempotencyKey,
		startsAt,
		endsAt: new Date(startsAt.getTime() + service.mins * 60_000),
		timezone: org.timezone,
		status: 'confirmed',
		version: 1,
		createdAt: now,
		updatedAt: now
	};
	try {
		await db.insert(s.booking).values(row);
	} catch (err) {
		// Replay race: the twin request landed first with our key.
		if (isUniqueViolation(err, { indexNames: ['booking_idem_uq'] })) {
			const twin = await db
				.select()
				.from(s.booking)
				.where(
					and(
						eq(s.booking.organizationId, org.id),
						eq(s.booking.idempotencyKey, input.idempotencyKey)
					)
				)
				.limit(1);
			if (twin[0]) return toPublic(twin[0], org.slug, true);
		}
		if (
			isUniqueViolation(err, {
				columns: [['booking.organization_id', 'booking.provider_id', 'booking.starts_at']],
				indexNames: ['booking_slot_claim_uq']
			})
		)
			throw new ConflictError('slot already booked');
		throw err;
	}
	return toPublic(row as typeof s.booking.$inferSelect, org.slug, false);
}

export const createPublicBooking = (db: Db, input: Parameters<typeof createPublicBookingImpl>[1]) =>
	toEffect(() => createPublicBookingImpl(db, input));

/** Booking by unguessable id (guest receipt page). Phone never exposed. */
export const getPublicBooking = (db: Db, id: string) =>
	toEffect(async () => {
		const rows = await db
			.select({ booking: s.booking, slug: s.organization.slug })
			.from(s.booking)
			.innerJoin(s.organization, eq(s.organization.id, s.booking.organizationId))
			.where(eq(s.booking.id, id))
			.limit(1);
		if (!rows[0]) throw new NotFoundError('booking not found');
		return {
			...toPublic(rows[0].booking, rows[0].slug, false),
			customerName: rows[0].booking.customerName
		};
	});
