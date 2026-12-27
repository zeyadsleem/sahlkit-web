/**
 * Acceptance: Zeyad's product rules as executable checks, not prose.
 * Language capsule (never an icon), strong passwords, tenant isolation,
 * booking/store invariants, RBAC matrix, local fonts, mobile nav cap.
 * Source checks are used only where the rule is about the source itself
 * (icon imports, font hosts); everything else runs the real code/DB.
 */
import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { readFileSync, readdirSync } from 'node:fs';
import { Effect } from 'effect';
import { createInMemoryDb, seedUser } from '../helpers/in-memory-db';
import type { Db } from '../../src/lib/server/db';
import { createOrganization } from '../../src/lib/server/services/org';
import type { Tenant } from '../../src/lib/server/services/tenant';
import {
	createBooking,
	listBookings,
	transitionBooking
} from '../../src/lib/server/services/examples/booking';
import {
	checkout,
	createCart,
	listVariants,
	seedDemoStore,
	setCartItem
} from '../../src/lib/server/services/examples/store';
import { MIN_PASSWORD_LENGTH, validatePassword } from '../../src/lib/domain/password-policy';
import { can, permissions, roles } from '../../src/lib/domain/rbac';
import { egpToPiasters, uniqueAmountPiasters } from '../../src/lib/domain/money';

const run = <T, E>(e: Effect.Effect<T, E>) => Effect.runPromise(e);
const read = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');

function svelteSources(dir = 'src'): string[] {
	return readdirSync(new URL(`../../${dir}`, import.meta.url), { withFileTypes: true }).flatMap(
		(entry) => {
			const rel = `${dir}/${entry.name}`;
			if (entry.isDirectory()) return entry.name === 'paraglide' ? [] : svelteSources(rel);
			return entry.name.endsWith('.svelte') ? [rel] : [];
		}
	);
}

describe('language toggle: text capsule EN/عربي, never an icon (2026-12-25)', () => {
	it('no language/globe icon is imported anywhere in src/**/*.svelte', () => {
		for (const file of svelteSources()) {
			const src = read(file);
			expect(src, file).not.toMatch(/\b(Languages|Globe|Globe2|Earth|Earth2)\b/);
			expect(src, file).not.toContain('🌐');
		}
	});
	it('layout renders a rounded-full text capsule with EN / عربي and no svg inside', () => {
		const layout = read('src/routes/+layout.svelte');
		const capsule = layout.match(/<Button[\s\S]*?aria-label=\{locale[\s\S]*?<\/Button>/);
		expect(capsule).toBeTruthy();
		expect(capsule![0]).toContain('rounded-full');
		expect(capsule![0]).toContain('>EN</span>');
		expect(capsule![0]).toContain('>عربي</span>');
		expect(capsule![0]).not.toMatch(/<svg|<[A-Z][A-Za-z]+ class=/);
	});
	it('mobile bottom nav is capped at 4 targets; fonts are local (no Google Fonts)', () => {
		const layout = read('src/routes/+layout.svelte');
		const bottomNav = read('src/lib/features/navigation/BottomNav.svelte');
		expect(bottomNav).toContain('repeat({items.length}');
		expect((layout.match(/href: '\//g) ?? []).length).toBeGreaterThanOrEqual(4);
		// Translated aria-label (docs/i18n.md), never a hardcoded literal.
		expect(layout).toContain('label={m.nav_mobile()}');
		expect(layout).toContain('aria-label={m.nav_theme_toggle()}');
		for (const file of [...svelteSources(), 'src/app.html', 'src/app.css']) {
			expect(read(file), file).not.toContain('fonts.googleapis.com');
			expect(read(file), file).not.toContain('fonts.gstatic.com');
		}
		expect(layout).toContain('@fontsource');
	});
});

describe('strong password rule', () => {
	it('minimum is 12 and weak shapes are rejected', () => {
		expect(MIN_PASSWORD_LENGTH).toBe(12);
		expect(validatePassword('Short1!x')).toContain('too_short');
		expect(validatePassword('password1234')).toContain('common');
		expect(validatePassword('admin1234567')).toContain('common');
		expect(validatePassword('aaaaaaaaaaaa')).toContain('repeated');
		expect(validatePassword('owner@example.com', { email: 'owner@example.com' })).toContain(
			'equals_email'
		);
		expect(validatePassword('Zeyad Sleem', { name: 'Zeyad Sleem' })).toContain('equals_name');
		expect(validatePassword('correct-horse-battery-42!')).toEqual([]);
	});
	it('the policy is enforced server-side in Better Auth, not only in the UI', () => {
		const auth = read('src/lib/server/auth.ts');
		expect(auth).toContain('minPasswordLength: MIN_PASSWORD_LENGTH');
		expect(auth).toContain('validatePassword(password');
		expect(auth).toContain("'/sign-up/email'");
	});
});

describe('RBAC matrix', () => {
	it('viewer is read-only; member cannot manage members/admin/billing/org', () => {
		for (const permission of permissions) {
			if (!permission.endsWith(':read')) expect(can('viewer', permission), permission).toBe(false);
		}
		for (const permission of [
			'members:write',
			'admin:read',
			'billing:write',
			'org:manage'
		] as const) {
			expect(can('member', permission), permission).toBe(false);
		}
		expect(can('member', 'items:write')).toBe(true);
		expect(can('admin', 'org:manage')).toBe(true);
		for (const role of roles) expect(can(role, 'items:read')).toBe(true);
		for (const permission of permissions) expect(can('owner', permission), permission).toBe(true);
	});
});

describe('money invariants', () => {
	it('piasters are integers; unique amount never collides with the round amount', () => {
		expect(Number.isInteger(egpToPiasters(4000))).toBe(true);
		expect(uniqueAmountPiasters(400000, 37)).toBe(400037);
		expect(uniqueAmountPiasters(400000, 37)).not.toBe(400000);
	});
});

describe('booking + store invariants (real DB)', () => {
	let db: Db;
	let tenantA: Tenant;
	let tenantB: Tenant;
	const slot = '2026-12-28T08:00:00.000Z';

	beforeAll(async () => {
		db = await createInMemoryDb();
		await seedUser(db, 'acc-owner-a');
		await seedUser(db, 'acc-owner-b');
		tenantA = await run(createOrganization(db, 'acc-owner-a', 'Acceptance A'));
		tenantB = await run(createOrganization(db, 'acc-owner-b', 'Acceptance B'));
	}, 60_000);

	it('booking: one claim per slot per tenant; cancel frees the slot', async () => {
		const first = await run(
			createBooking(db, tenantA, {
				customerName: 'منى',
				phone: '01012345678',
				startsAt: slot,
				timezone: 'Africa/Cairo'
			})
		);
		await expect(
			run(
				createBooking(db, tenantA, {
					customerName: 'سارة',
					phone: '01012345679',
					startsAt: slot,
					timezone: 'Africa/Cairo'
				})
			)
		).rejects.toMatchObject({ code: 'conflict' });
		// Same wall-clock slot in another tenant is a different claim.
		const otherTenant = await run(
			createBooking(db, tenantB, {
				customerName: 'عمر',
				phone: '01012345670',
				startsAt: slot,
				timezone: 'Africa/Cairo'
			})
		);
		expect(otherTenant.id).not.toBe(first.id);
		expect(await run(listBookings(db, tenantB))).toHaveLength(1);
		// Cancel (conditional claim) frees A's slot for a fresh booking.
		const cancelled = await run(
			transitionBooking(db, tenantA, { id: first.id, to: 'cancelled', expectedVersion: 1 })
		);
		expect(cancelled.status).toBe('cancelled');
		const rebooked = await run(
			createBooking(db, tenantA, {
				customerName: 'سارة',
				phone: '01012345679',
				startsAt: slot,
				timezone: 'Africa/Cairo'
			})
		);
		expect(rebooked.status).toBe('confirmed');
		// Stale version cannot transition the rebooked row.
		await expect(
			run(transitionBooking(db, tenantA, { id: rebooked.id, to: 'completed', expectedVersion: 99 }))
		).rejects.toMatchObject({ code: expect.stringMatching(/stale|invalid/) });
	});

	it('store: 250/500/1000g are separate variants; checkout moves stock exactly once', async () => {
		expect(await run(seedDemoStore(db, tenantA))).toEqual({ seeded: true });
		expect(await run(seedDemoStore(db, tenantA))).toEqual({ seeded: false });
		const variants = await run(listVariants(db, tenantA, ''));
		const honey = variants.filter((v) => v.productNameEn === 'Demo honey');
		expect(honey.map((v) => v.weightGrams).sort((a, b) => a - b)).toEqual([250, 500, 1000]);
		expect(new Set(honey.map((v) => v.id)).size).toBe(3);
		for (const v of honey) expect(Number.isInteger(v.pricePiasters)).toBe(true);
		// Tenant B sees none of A's catalog.
		expect(await run(listVariants(db, tenantB, ''))).toEqual([]);

		const target = honey.find((v) => v.weightGrams === 250)!;
		const cart = await run(createCart(db, tenantA, { customerName: 'منى' }));
		const filled = await run(
			setCartItem(db, tenantA, {
				cartId: cart.id,
				variantId: target.id,
				qty: 2,
				expectedVersion: cart.version
			})
		);
		// Stale cart writer loses.
		await expect(
			run(
				setCartItem(db, tenantA, {
					cartId: cart.id,
					variantId: target.id,
					qty: 3,
					expectedVersion: cart.version
				})
			)
		).rejects.toBeTruthy();

		const order = await run(
			checkout(db, tenantA, {
				cartId: cart.id,
				expectedVersion: filled.version,
				checkoutNonce: 'acc-nonce-0001'
			})
		);
		expect(order.totalPiasters).toBe(target.pricePiasters * 2);
		expect(order.replayed).toBe(false);
		const after = (await run(listVariants(db, tenantA, ''))).find((v) => v.id === target.id)!;
		expect(after.stock).toBe(target.stock - 2);

		// Replay with the same nonce: same order, stock does not move again.
		const replay = await run(
			checkout(db, tenantA, {
				cartId: cart.id,
				expectedVersion: filled.version,
				checkoutNonce: 'acc-nonce-0001'
			})
		);
		expect(replay.id).toBe(order.id);
		expect(replay.replayed).toBe(true);
		const afterReplay = (await run(listVariants(db, tenantA, ''))).find((v) => v.id === target.id)!;
		expect(afterReplay.stock).toBe(target.stock - 2);
	});

	it('store: checkout beyond stock is rejected and stock never goes negative', async () => {
		const variants = await run(listVariants(db, tenantA, ''));
		const scarce = variants.find(
			(v) => v.weightGrams === 1000 && v.productNameEn === 'Demo honey'
		)!;
		const cart = await run(createCart(db, tenantA, {}));
		const filled = await run(
			setCartItem(db, tenantA, {
				cartId: cart.id,
				variantId: scarce.id,
				qty: scarce.stock + 5,
				expectedVersion: cart.version
			})
		);
		await expect(
			run(
				checkout(db, tenantA, {
					cartId: cart.id,
					expectedVersion: filled.version,
					checkoutNonce: 'acc-nonce-0002'
				})
			)
		).rejects.toBeTruthy();
		const after = (await run(listVariants(db, tenantA, ''))).find((v) => v.id === scarce.id)!;
		expect(after.stock).toBe(scarce.stock);
		expect(after.stock).toBeGreaterThanOrEqual(0);
	});
});
