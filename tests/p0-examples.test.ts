import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql';
import { eq, sql } from 'drizzle-orm';
import { Effect } from 'effect';
import { readFileSync } from 'node:fs';
import * as schema from '../src/lib/server/db/schema';
import type { Db } from '../src/lib/server/db';
import { createOrganization } from '../src/lib/server/services/org';
import type { Tenant } from '../src/lib/server/services/tenant';
import {
	createBooking,
	listBookings,
	listSlots,
	transitionBooking
} from '../src/lib/server/services/examples/booking';
import {
	checkout,
	createCart,
	listOrders,
	listVariants,
	seedDemoStore,
	setCartItem
} from '../src/lib/server/services/examples/store';
import {
	createManualPayment,
	reviewManualPayment,
	submitManualProof
} from '../src/lib/server/services/manual-payments';
import { listCustomers, upsertCustomer } from '../src/lib/server/services/crm';
import { getPublicTenant, updateBranding } from '../src/lib/server/services/public-tenant';
import { claimWhatsappReminder } from '../src/lib/server/services/whatsapp';
import {
	egpToPiasters,
	formatPiasters,
	percentOf,
	uniqueAmountPiasters
} from '../src/lib/domain/money';
import { generateSlots, zonedTimeToUtc, dayKeyInTimezone } from '../src/lib/domain/time-slots';
import { normalizePhone, renderWhatsappTemplate, whatsappLink } from '../src/lib/domain/whatsapp';
import { defineMachine } from '../src/lib/domain/state-machine';

const run = <T, E>(e: Effect.Effect<T, E>) => Effect.runPromise(e);
let db: Db;
let tenant: Tenant;
let other: Tenant;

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
			.filter(Boolean)) {
			await db.run(sql.raw(stmt));
		}
	}
	const now = new Date();
	for (const id of ['owner-1', 'owner-2']) {
		await db.insert(schema.user).values({
			id,
			name: id,
			email: `${id}@test.dev`,
			emailVerified: true,
			createdAt: now,
			updatedAt: now
		});
	}
	tenant = await run(createOrganization(db, 'owner-1', 'Clinic Demo'));
	other = await run(createOrganization(db, 'owner-2', 'Other Org'));
});

describe('domain: money / slots / whatsapp / machine', () => {
	it('money is integer piasters with central half-up rounding', () => {
		expect(egpToPiasters(4000)).toBe(400000);
		expect(egpToPiasters(10.005)).toBe(1001);
		expect(percentOf(10001, 10)).toBe(1000);
		expect(uniqueAmountPiasters(400000, 37)).toBe(400037);
		expect(uniqueAmountPiasters(400050, 1)).toBe(400101);
		expect(formatPiasters(400037, 'en')).toBe('4,000.37');
	});
	it('timezone slots: Cairo wall clock → UTC, day key', () => {
		// Africa/Cairo is UTC+2 in winter.
		expect(zonedTimeToUtc('2026-12-27', '10:00', 'Africa/Cairo').toISOString()).toBe(
			'2026-12-27T08:00:00.000Z'
		);
		const slots = generateSlots({
			date: '2026-12-27',
			timezone: 'Africa/Cairo',
			open: '10:00',
			close: '12:00',
			stepMinutes: 30
		});
		expect(slots).toHaveLength(4);
		expect(dayKeyInTimezone(new Date('2026-12-26T23:30:00Z'), 'Africa/Cairo')).toBe('2026-12-27');
	});
	it('whatsapp templates ar/en + phone normalization', () => {
		expect(normalizePhone('01012345678')).toBe('201012345678');
		expect(normalizePhone('+20 101 234 5678')).toBe('201012345678');
		expect(whatsappLink('01012345678', 'أهلًا')).toContain('https://wa.me/201012345678?text=');
		expect(
			renderWhatsappTemplate('booking_reminder', 'en', {
				name: 'Mona',
				org: 'Clinic',
				when: 'Sun 10:00'
			})
		).toContain('Mona');
		expect(
			renderWhatsappTemplate('booking_reminder', 'ar', { name: 'منى', org: 'عيادة', when: 'الأحد' })
		).toContain('منى');
	});
	it('state machine helper', () => {
		const m = defineMachine({ a: ['b'], b: [] } as const);
		expect(m.can('a', 'b')).toBe(true);
		expect(m.isTerminal('b')).toBe(true);
		expect(() => m.assert('b', 'a')).toThrow();
	});
});

describe('booking example: atomic slot claim', () => {
	it('10 simultaneous bookings for one slot: exactly 1 wins, 9 conflict', async () => {
		const slot = listSlots({ date: '2027-01-05', timezone: 'Africa/Cairo' })[0];
		const results = await Promise.allSettled(
			Array.from({ length: 10 }, (_, i) =>
				run(
					createBooking(db, tenant, {
						customerName: `Customer ${i}`,
						phone: '01012345678',
						serviceName: 'Checkup',
						startsAt: slot.startsAt,
						timezone: 'Africa/Cairo'
					})
				)
			)
		);
		const ok = results.filter((r) => r.status === 'fulfilled');
		const failed = results.filter((r) => r.status === 'rejected');
		expect(ok).toHaveLength(1);
		expect(failed).toHaveLength(9);
		for (const f of failed)
			expect((f as PromiseRejectedResult).reason).toMatchObject({ code: 'conflict' });
		const confirmed = (await run(listBookings(db, tenant))).filter(
			(b) => b.startsAt === slot.startsAt && b.status === 'confirmed'
		);
		expect(confirmed).toHaveLength(1);
		// Reminder outbox row landed exactly once (batch with the winner).
		const outboxRows = await db
			.select()
			.from(schema.outbox)
			.where(eq(schema.outbox.type, 'whatsapp.reminder'));
		expect(outboxRows).toHaveLength(1);
	});
	it('conditional cancel frees the slot; double cancel: exactly one wins', async () => {
		const slot = listSlots({ date: '2027-01-06', timezone: 'Africa/Cairo' })[0];
		const booking = await run(
			createBooking(db, tenant, {
				customerName: 'Mona',
				phone: '01012345678',
				startsAt: slot.startsAt
			})
		);
		const results = await Promise.allSettled([
			run(transitionBooking(db, tenant, { id: booking.id, to: 'cancelled', expectedVersion: 1 })),
			run(transitionBooking(db, tenant, { id: booking.id, to: 'cancelled', expectedVersion: 1 }))
		]);
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
		// Slot is free again after cancel.
		const rebooked = await run(
			createBooking(db, tenant, {
				customerName: 'Sara',
				phone: '01098765432',
				startsAt: slot.startsAt
			})
		);
		expect(rebooked.status).toBe('confirmed');
		// Cross-tenant cannot see it.
		expect((await run(listBookings(db, other))).find((b) => b.id === rebooked.id)).toBeUndefined();
	});
});

describe('store example: variants, versioned cart, stock CAS, nonce replay', () => {
	it('250/500/1000g are separate variants; stale cart write = 409', async () => {
		await run(seedDemoStore(db, tenant));
		const variants = await run(listVariants(db, tenant));
		expect(variants.map((v) => v.weightGrams)).toContain(250);
		expect(variants.map((v) => v.weightGrams)).toContain(500);
		expect(variants.map((v) => v.weightGrams)).toContain(1000);
		const v = variants[0];
		let cart = await run(createCart(db, tenant, { customerName: 'Mona', phone: '01012345678' }));
		cart = await run(
			setCartItem(db, tenant, {
				cartId: cart.id,
				variantId: v.id,
				qty: 2,
				expectedVersion: cart.version
			})
		);
		expect(cart.version).toBe(2);
		await expect(
			run(setCartItem(db, tenant, { cartId: cart.id, variantId: v.id, qty: 5, expectedVersion: 1 }))
		).rejects.toMatchObject({ code: 'stale' });
	});
	it('checkout replay with same nonce returns original order, stock moves once', async () => {
		const variants = await run(listVariants(db, tenant));
		const v = variants.find((x) => x.weightGrams === 500)!;
		const stockBefore = v.stock;
		let cart = await run(createCart(db, tenant, {}));
		cart = await run(
			setCartItem(db, tenant, {
				cartId: cart.id,
				variantId: v.id,
				qty: 3,
				expectedVersion: cart.version
			})
		);
		const nonce = 'checkout-nonce-001';
		const first = await run(
			checkout(db, tenant, { cartId: cart.id, expectedVersion: cart.version, checkoutNonce: nonce })
		);
		const replay = await run(
			checkout(db, tenant, { cartId: cart.id, expectedVersion: cart.version, checkoutNonce: nonce })
		);
		expect(first.replayed).toBe(false);
		expect(replay.replayed).toBe(true);
		expect(replay.id).toBe(first.id);
		expect(first.totalPiasters).toBe(v.pricePiasters * 3);
		const after = (await run(listVariants(db, tenant))).find((x) => x.id === v.id)!;
		expect(after.stock).toBe(stockBefore - 3);
		expect(
			(await run(listOrders(db, tenant))).filter((o) => o.checkoutNonce === nonce)
		).toHaveLength(1);
	});
	it('last unit: 2 simultaneous checkouts, exactly 1 wins, stock never negative', async () => {
		const variants = await run(listVariants(db, tenant));
		const v = variants.find((x) => x.weightGrams === 1000)!;
		await db
			.update(schema.productVariant)
			.set({ stock: 1 })
			.where(eq(schema.productVariant.id, v.id));
		const mkCart = async () => {
			let cart = await run(createCart(db, tenant, {}));
			cart = await run(
				setCartItem(db, tenant, {
					cartId: cart.id,
					variantId: v.id,
					qty: 1,
					expectedVersion: cart.version
				})
			);
			return cart;
		};
		const [c1, c2] = [await mkCart(), await mkCart()];
		const results = await Promise.allSettled([
			run(
				checkout(db, tenant, {
					cartId: c1.id,
					expectedVersion: c1.version,
					checkoutNonce: 'race-nonce-a01'
				})
			),
			run(
				checkout(db, tenant, {
					cartId: c2.id,
					expectedVersion: c2.version,
					checkoutNonce: 'race-nonce-b01'
				})
			)
		]);
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
		const after = (await run(listVariants(db, tenant))).find((x) => x.id === v.id)!;
		expect(after.stock).toBe(0);
	});
});

describe('manual payment: unique amount, proof, atomic approve', () => {
	it('proof alone never activates; wrong amount rejected; double approve: 1 wins', async () => {
		const payment = await run(
			createManualPayment(db, tenant, {
				purpose: 'اشتراك سنة',
				amountPiasters: 400000,
				customerName: 'Mona',
				phone: '01012345678'
			})
		);
		expect(payment.uniqueAmountPiasters).toBeGreaterThan(400000);
		expect(payment.uniqueAmountPiasters).toBeLessThan(400100);
		expect(payment.referenceCode).toMatch(/^PAY-/);
		const proofed = await run(
			submitManualProof(db, tenant, { id: payment.id, proofNote: 'screenshot' })
		);
		expect(proofed.status).toBe('proof_submitted');
		expect(proofed.activatedAt).toBeNull();
		await expect(
			run(
				reviewManualPayment(db, tenant, {
					id: payment.id,
					decision: 'approved',
					expectedVersion: proofed.version,
					receivedAmountPiasters: 400000 // rounded — must not activate
				})
			)
		).rejects.toMatchObject({ code: 'invalid' });
		const results = await Promise.allSettled([
			run(
				reviewManualPayment(db, tenant, {
					id: payment.id,
					decision: 'approved',
					expectedVersion: proofed.version,
					receivedAmountPiasters: payment.uniqueAmountPiasters
				})
			),
			run(
				reviewManualPayment(db, tenant, {
					id: payment.id,
					decision: 'approved',
					expectedVersion: proofed.version,
					receivedAmountPiasters: payment.uniqueAmountPiasters
				})
			)
		]);
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
		const winner = (
			results.find((r) => r.status === 'fulfilled') as PromiseFulfilledResult<{
				status: string;
				activatedAt: string | null;
			}>
		).value;
		expect(winner.status).toBe('approved');
		expect(winner.activatedAt).not.toBeNull();
	});
	it('20 simultaneous pending payments get 20 distinct unique amounts', async () => {
		const payments = await Promise.all(
			Array.from({ length: 20 }, () =>
				run(createManualPayment(db, tenant, { purpose: 'sub', amountPiasters: 100000 }))
			)
		);
		expect(new Set(payments.map((p) => p.uniqueAmountPiasters)).size).toBe(20);
		expect(new Set(payments.map((p) => p.referenceCode)).size).toBe(20);
	});
});

describe('whatsapp reminder claim once/day + CRM + public tenant', () => {
	it('5 simultaneous reminder claims: exactly 1 link', async () => {
		const results = await Promise.all(
			Array.from({ length: 5 }, () =>
				run(
					claimWhatsappReminder(db, tenant, {
						phone: '01012345678',
						template: 'booking_reminder',
						locale: 'ar',
						vars: { name: 'منى', when: 'بكرة 10' }
					})
				)
			)
		);
		expect(results.filter((r) => r.claimed)).toHaveLength(1);
		expect(results.filter((r) => r.link)).toHaveLength(1);
	});
	it('CRM upsert by phone converges; Arabic search matches', async () => {
		await run(upsertCustomer(db, tenant, { name: 'منى أحمد', phone: '01012345678' }));
		const again = await run(
			upsertCustomer(db, tenant, { name: 'منى أحمد', phone: '+201012345678', tags: 'vip' })
		);
		const all = await run(listCustomers(db, tenant));
		expect(all.filter((c) => c.phone === '201012345678')).toHaveLength(1);
		expect(again.tags).toBe('vip');
		expect((await run(listCustomers(db, tenant, 'مني'))).length).toBeGreaterThan(0);
		expect(await run(listCustomers(db, other))).toHaveLength(0);
	});
	it('public tenant by slug exposes brand+products only; disabled = 404', async () => {
		await run(
			updateBranding(db, tenant, {
				brandColor: '#123456',
				whatsappPhone: '01012345678',
				timezone: 'Africa/Cairo',
				publicEnabled: true
			})
		);
		const pub = await run(getPublicTenant(db, tenant.organizationSlug));
		expect(pub.brandColor).toBe('#123456');
		expect(pub.whatsappLink).toContain('wa.me/201012345678');
		expect(pub.products.length).toBeGreaterThan(0);
		expect(JSON.stringify(pub)).not.toContain('owner-1');
		await run(updateBranding(db, tenant, { publicEnabled: false }));
		await expect(run(getPublicTenant(db, tenant.organizationSlug))).rejects.toMatchObject({
			code: 'not_found'
		});
		await run(updateBranding(db, tenant, { publicEnabled: true }));
	});
});
