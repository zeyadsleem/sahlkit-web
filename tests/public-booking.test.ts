/**
 * Public guest booking concurrency gate: two simultaneous guests for the
 * same provider slot — exactly one wins (partial unique index), the loser
 * gets a proven conflict; same idempotency key replays the original;
 * unknown slug is not_found; price comes from the server catalog.
 */
import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql';
import { sql } from 'drizzle-orm';
import { Effect, Exit, Cause } from 'effect';
import { readFileSync } from 'node:fs';
import * as schema from '../src/lib/server/db/schema';
import type { Db } from '../src/lib/server/db';
import {
	createPublicBooking,
	getPublicOrg,
	listTakenSlots
} from '../src/lib/server/services/public-booking';
import { ServiceError } from '../src/lib/domain/errors';

let db: Db;
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(
	new Date(Date.now() + 7 * 86_400_000)
);
const input = (key: string) => ({
	slug: 'test-clinic',
	serviceId: 'consult',
	providerId: 'sara',
	date,
	time: '10:00',
	customerName: 'Guest One',
	phone: '01001234567',
	idempotencyKey: key
});

beforeAll(async () => {
	db = drizzle(createClient({ url: ':memory:' }), { schema }) as Db;
	for (const file of [
		'0000_init.sql',
		'0001_features.sql',
		'0002_p0_examples.sql',
		'0003_perf_indexes.sql',
		'0004_public_booking.sql'
	]) {
		const text = readFileSync(new URL(`../migrations/${file}`, import.meta.url), 'utf8');
		for (const stmt of text
			.split('--> statement-breakpoint')
			.map((s) => s.trim())
			.filter(Boolean))
			await db.run(sql.raw(stmt));
	}
	await db.insert(schema.organization).values({
		id: 'org-test',
		name: 'Test Clinic',
		slug: 'test-clinic',
		timezone: 'Africa/Cairo',
		publicEnabled: true,
		createdAt: new Date()
	});
});

describe('public guest booking', () => {
	it('unknown slug is not_found (404 path)', async () => {
		const exit = await Effect.runPromiseExit(getPublicOrg(db, 'nope-unknown'));
		expect(Exit.isFailure(exit)).toBe(true);
		if (Exit.isFailure(exit)) {
			const err = Cause.squash(exit.cause);
			expect(err).toBeInstanceOf(ServiceError);
			expect((err as ServiceError).code).toBe('not_found');
		}
	});

	it('two simultaneous guests, one slot: exactly one wins', async () => {
		const results = await Promise.all([
			Effect.runPromiseExit(createPublicBooking(db, input('key-aaaa-1'))),
			Effect.runPromiseExit(createPublicBooking(db, input('key-bbbb-2')))
		]);
		const ok = results.filter(Exit.isSuccess);
		const failed = results.filter(Exit.isFailure);
		expect(ok.length).toBe(1);
		expect(failed.length).toBe(1);
		if (Exit.isSuccess(ok[0])) {
			expect(ok[0].value.pricePiasters).toBe(400_00); // server catalog
			expect(ok[0].value.paidPiasters).toBe(0); // never fake-paid
			expect(ok[0].value.time).toBe('10:00');
		}
		if (Exit.isFailure(failed[0])) {
			const err = Cause.squash(failed[0].cause);
			expect((err as ServiceError).code).toBe('conflict');
		}
		const taken = await Effect.runPromise(
			listTakenSlots(db, { slug: 'test-clinic', providerId: 'sara', date })
		);
		expect(taken).toContain('10:00');
	});

	it('same idempotency key replays the original booking', async () => {
		const first = await Effect.runPromise(
			createPublicBooking(db, { ...input('key-replay-1'), time: '11:00' })
		);
		const replay = await Effect.runPromise(
			createPublicBooking(db, { ...input('key-replay-1'), time: '11:00' })
		);
		expect(replay.id).toBe(first.id);
		expect(replay.replayed).toBe(true);
	});

	it('past slot and unknown service are invalid, never confirmed', async () => {
		const past = await Effect.runPromiseExit(
			createPublicBooking(db, { ...input('key-past-1'), date: '2020-01-01' })
		);
		expect(Exit.isFailure(past)).toBe(true);
		const bad = await Effect.runPromiseExit(
			createPublicBooking(db, { ...input('key-bad-1'), serviceId: 'nope' })
		);
		expect(Exit.isFailure(bad)).toBe(true);
	});
});
