/**
 * EXAMPLE (deletable, docs/examples.md): store with per-weight variants.
 * Lessons merged from Beeking/Wasl: 250/500/1000g are separate sellable
 * variants (never price×grams math), money is integer piasters, the cart
 * is version-CAS (stale writer = 409), stock decrements are conditional
 * UPDATEs with the bound in the statement, and checkout is nonce-idempotent
 * (replay returns the original order, stock moves exactly once).
 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { Effect } from 'effect';
import type { Db } from '../../db';
import * as s from '../../db/schema';
import { ConflictError, InvalidError, NotFoundError, StaleError } from '../../../domain/errors';
import { formatEgp, sumPiasters } from '../../../domain/money';
import { matchesSearch } from '../../../domain/search';
import { renderWhatsappTemplate, whatsappLink } from '../../../domain/whatsapp';
import { audit, requirePermission, toEffect, type Tenant } from '../tenant';

export interface VariantRow {
	id: string;
	productId: string;
	productNameAr: string;
	productNameEn: string;
	weightGrams: number;
	pricePiasters: number;
	priceLabel: string;
	stock: number;
	version: number;
}

async function listVariantsImpl(db: Db, tenant: Tenant, query = ''): Promise<VariantRow[]> {
	requirePermission(tenant, 'store:read');
	const rows = await db
		.select({
			id: s.productVariant.id,
			productId: s.productVariant.productId,
			productNameAr: s.product.nameAr,
			productNameEn: s.product.nameEn,
			weightGrams: s.productVariant.weightGrams,
			pricePiasters: s.productVariant.pricePiasters,
			stock: s.productVariant.stock,
			version: s.productVariant.version
		})
		.from(s.productVariant)
		.innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
		.where(
			and(eq(s.productVariant.organizationId, tenant.organizationId), eq(s.product.active, true))
		)
		.orderBy(asc(s.product.nameAr), asc(s.productVariant.weightGrams))
		.limit(1000);
	// Arabic-aware instant search (normalize ة/ه, ى/ي, diacritics) — Beeking lesson.
	return rows
		.filter((r) => matchesSearch(`${r.productNameAr} ${r.productNameEn}`, query))
		.map((r) => ({ ...r, priceLabel: formatEgp(r.pricePiasters) }));
}

/** Labelled demo catalog so the example works on first open. Idempotent. */
async function seedDemoStoreImpl(db: Db, tenant: Tenant): Promise<{ seeded: boolean }> {
	requirePermission(tenant, 'store:write');
	const existing = await db
		.select({ id: s.product.id })
		.from(s.product)
		.where(eq(s.product.organizationId, tenant.organizationId))
		.limit(1);
	if (existing[0]) return { seeded: false };
	const now = new Date();
	const demo: Array<[string, string, Array<[number, number, number]>]> = [
		// nameAr, nameEn, [weightGrams, pricePiasters, stock] — weights separate.
		[
			'منتج تجريبي — عسل',
			'Demo honey',
			[
				[250, 9000, 20],
				[500, 16000, 15],
				[1000, 29000, 8]
			]
		],
		[
			'منتج تجريبي — تمر',
			'Demo dates',
			[
				[250, 6000, 30],
				[500, 11000, 25],
				[1000, 20000, 10]
			]
		]
	];
	for (const [nameAr, nameEn, variants] of demo) {
		const productId = crypto.randomUUID();
		await db.batch([
			db.insert(s.product).values({
				id: productId,
				organizationId: tenant.organizationId,
				nameAr,
				nameEn,
				active: true,
				createdAt: now
			}),
			...variants.map(([weightGrams, pricePiasters, stock]) =>
				db.insert(s.productVariant).values({
					id: crypto.randomUUID(),
					organizationId: tenant.organizationId,
					productId,
					weightGrams,
					pricePiasters,
					stock,
					version: 1,
					createdAt: now,
					updatedAt: now
				})
			)
		]);
	}
	return { seeded: true };
}

export interface CartRow {
	id: string;
	status: string;
	version: number;
	items: Array<{ variantId: string; qty: number }>;
}

async function readCart(db: Db, tenant: Tenant, cartId: string): Promise<CartRow> {
	const carts = await db
		.select()
		.from(s.cart)
		.where(and(eq(s.cart.id, cartId), eq(s.cart.organizationId, tenant.organizationId)))
		.limit(1);
	if (!carts[0]) throw new NotFoundError('cart not found');
	const items = await db
		.select({ variantId: s.cartItem.variantId, qty: s.cartItem.qty })
		.from(s.cartItem)
		.where(eq(s.cartItem.cartId, cartId))
		.limit(100);
	return { id: carts[0].id, status: carts[0].status, version: carts[0].version, items };
}

async function createCartImpl(
	db: Db,
	tenant: Tenant,
	input: { customerName?: string; phone?: string }
): Promise<CartRow> {
	requirePermission(tenant, 'store:write');
	const now = new Date();
	const id = crypto.randomUUID();
	await db.insert(s.cart).values({
		id,
		organizationId: tenant.organizationId,
		customerName: input.customerName ?? '',
		phone: input.phone ?? '',
		status: 'open',
		version: 1,
		createdAt: now,
		updatedAt: now
	});
	return { id, status: 'open', version: 1, items: [] };
}

/**
 * Versioned cart mutation: claim the version first (conditional UPDATE),
 * only the claim winner writes the item. A stale tab/second device gets
 * 409 instead of silently overwriting a newer cart (ordering lesson).
 */
async function setCartItemImpl(
	db: Db,
	tenant: Tenant,
	input: { cartId: string; variantId: string; qty: number; expectedVersion: number }
): Promise<CartRow> {
	requirePermission(tenant, 'store:write');
	if (input.qty < 0 || input.qty > 999) throw new InvalidError('qty out of range');
	const claimed = await db
		.update(s.cart)
		.set({ version: input.expectedVersion + 1, updatedAt: new Date() })
		.where(
			and(
				eq(s.cart.id, input.cartId),
				eq(s.cart.organizationId, tenant.organizationId),
				eq(s.cart.status, 'open'),
				eq(s.cart.version, input.expectedVersion)
			)
		)
		.returning({ id: s.cart.id });
	if (!claimed[0]) throw new StaleError('cart changed concurrently (409)');
	if (input.qty === 0) {
		await db
			.delete(s.cartItem)
			.where(and(eq(s.cartItem.cartId, input.cartId), eq(s.cartItem.variantId, input.variantId)));
	} else {
		await db
			.insert(s.cartItem)
			.values({
				id: crypto.randomUUID(),
				organizationId: tenant.organizationId,
				cartId: input.cartId,
				variantId: input.variantId,
				qty: input.qty,
				createdAt: new Date()
			})
			.onConflictDoUpdate({
				target: [s.cartItem.cartId, s.cartItem.variantId],
				set: { qty: input.qty }
			});
	}
	return readCart(db, tenant, input.cartId);
}

export interface OrderRow {
	id: string;
	totalPiasters: number;
	totalLabel: string;
	status: string;
	checkoutNonce: string;
	replayed: boolean;
	whatsappLink: string | null;
	items: Array<{
		productName: string;
		weightGrams: number;
		unitPricePiasters: number;
		qty: number;
	}>;
}

async function readOrder(db: Db, tenant: Tenant, orderId: string, replayed: boolean) {
	const orders = await db
		.select()
		.from(s.shopOrder)
		.where(and(eq(s.shopOrder.id, orderId), eq(s.shopOrder.organizationId, tenant.organizationId)))
		.limit(1);
	if (!orders[0]) throw new NotFoundError('order not found');
	const items = await db
		.select({
			productName: s.shopOrderItem.productName,
			weightGrams: s.shopOrderItem.weightGrams,
			unitPricePiasters: s.shopOrderItem.unitPricePiasters,
			qty: s.shopOrderItem.qty
		})
		.from(s.shopOrderItem)
		.where(eq(s.shopOrderItem.orderId, orderId))
		.limit(100);
	const o = orders[0];
	return {
		id: o.id,
		totalPiasters: o.totalPiasters,
		totalLabel: formatEgp(o.totalPiasters),
		status: o.status,
		checkoutNonce: o.checkoutNonce,
		replayed,
		whatsappLink: o.phone
			? whatsappLink(
					o.phone,
					renderWhatsappTemplate('order_received', 'ar', {
						name: o.customerName,
						org: tenant.organizationName,
						order: o.id.slice(0, 8),
						amount: formatEgp(o.totalPiasters)
					})
				)
			: null,
		items
	} satisfies OrderRow;
}

/**
 * Checkout: nonce replay → cart version claim → conditional stock
 * decrements (bound in SQL, CAS version bump) → order+items batch.
 * Any failure compensates already-decremented stock and reopens the cart;
 * a lost nonce race returns the winner's order after compensation.
 */
async function checkoutImpl(
	db: Db,
	tenant: Tenant,
	input: { cartId: string; expectedVersion: number; checkoutNonce: string }
): Promise<OrderRow> {
	requirePermission(tenant, 'store:write');
	const replay = await db
		.select({ id: s.shopOrder.id })
		.from(s.shopOrder)
		.where(
			and(
				eq(s.shopOrder.organizationId, tenant.organizationId),
				eq(s.shopOrder.checkoutNonce, input.checkoutNonce)
			)
		)
		.limit(1);
	if (replay[0]) return readOrder(db, tenant, replay[0].id, true);

	const cart = await readCart(db, tenant, input.cartId);
	if (!cart.items.length) throw new InvalidError('cart is empty');
	const claimed = await db
		.update(s.cart)
		.set({ status: 'checked_out', version: input.expectedVersion + 1, updatedAt: new Date() })
		.where(
			and(
				eq(s.cart.id, input.cartId),
				eq(s.cart.organizationId, tenant.organizationId),
				eq(s.cart.status, 'open'),
				eq(s.cart.version, input.expectedVersion)
			)
		)
		.returning({ id: s.cart.id });
	if (!claimed[0]) {
		// Maybe the same nonce already won under another request.
		const winner = await db
			.select({ id: s.shopOrder.id })
			.from(s.shopOrder)
			.where(
				and(
					eq(s.shopOrder.organizationId, tenant.organizationId),
					eq(s.shopOrder.checkoutNonce, input.checkoutNonce)
				)
			)
			.limit(1);
		if (winner[0]) return readOrder(db, tenant, winner[0].id, true);
		throw new StaleError('cart changed concurrently (409)');
	}

	const decremented: Array<{ variantId: string; qty: number }> = [];
	const compensate = async () => {
		for (const d of decremented) {
			await db
				.update(s.productVariant)
				.set({
					stock: sql`${s.productVariant.stock} + ${d.qty}`,
					version: sql`${s.productVariant.version} + 1`,
					updatedAt: new Date()
				})
				.where(eq(s.productVariant.id, d.variantId));
		}
		await db
			.update(s.cart)
			.set({ status: 'open', version: input.expectedVersion + 2, updatedAt: new Date() })
			.where(and(eq(s.cart.id, input.cartId), eq(s.cart.status, 'checked_out')));
	};

	// One batched name lookup for all lines (speed-engineer: no N+1 read
	// inside the stock-claim loop below).
	const nameRows = await db
		.select({ variantId: s.productVariant.id, nameAr: s.product.nameAr })
		.from(s.productVariant)
		.innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
		.where(
			inArray(
				s.productVariant.id,
				cart.items.map((i) => i.variantId)
			)
		)
		.limit(100);
	const nameByVariant = new Map(nameRows.map((r) => [r.variantId, r.nameAr]));
	try {
		const lines: OrderRow['items'] = [];
		for (const item of cart.items) {
			// Atomic stock claim: decrement + bound in one statement.
			const updated = await db
				.update(s.productVariant)
				.set({
					stock: sql`${s.productVariant.stock} - ${item.qty}`,
					version: sql`${s.productVariant.version} + 1`,
					updatedAt: new Date()
				})
				.where(
					and(
						eq(s.productVariant.id, item.variantId),
						eq(s.productVariant.organizationId, tenant.organizationId),
						sql`${s.productVariant.stock} >= ${item.qty}`
					)
				)
				.returning();
			if (!updated[0]) throw new ConflictError('insufficient stock');
			decremented.push({ variantId: item.variantId, qty: item.qty });
			lines.push({
				productName: nameByVariant.get(item.variantId) ?? '',
				weightGrams: updated[0].weightGrams,
				unitPricePiasters: updated[0].pricePiasters,
				qty: item.qty
			});
		}
		const totalPiasters = sumPiasters(lines.map((l) => l.unitPricePiasters * l.qty));
		const carts = await db.select().from(s.cart).where(eq(s.cart.id, input.cartId)).limit(1);
		const orderId = crypto.randomUUID();
		const now = new Date();
		await db.batch([
			db.insert(s.shopOrder).values({
				id: orderId,
				organizationId: tenant.organizationId,
				cartId: input.cartId,
				customerName: carts[0]?.customerName ?? '',
				phone: carts[0]?.phone ?? '',
				totalPiasters,
				status: 'pending',
				checkoutNonce: input.checkoutNonce,
				version: 1,
				createdAt: now,
				updatedAt: now
			}),
			...lines.map((l, i) =>
				db.insert(s.shopOrderItem).values({
					id: crypto.randomUUID(),
					organizationId: tenant.organizationId,
					orderId,
					variantId: cart.items[i].variantId,
					...l
				})
			)
		]);
		await audit(db, tenant, 'order.create', 'shop_order', orderId);
		return readOrder(db, tenant, orderId, false);
	} catch (err) {
		await compensate();
		if (err instanceof ConflictError) throw err;
		const winner = await db
			.select({ id: s.shopOrder.id })
			.from(s.shopOrder)
			.where(
				and(
					eq(s.shopOrder.organizationId, tenant.organizationId),
					eq(s.shopOrder.checkoutNonce, input.checkoutNonce)
				)
			)
			.limit(1);
		if (winner[0]) return readOrder(db, tenant, winner[0].id, true);
		throw err;
	}
}

async function listOrdersImpl(db: Db, tenant: Tenant): Promise<OrderRow[]> {
	requirePermission(tenant, 'store:read');
	const orders = await db
		.select({ id: s.shopOrder.id })
		.from(s.shopOrder)
		.where(eq(s.shopOrder.organizationId, tenant.organizationId))
		.orderBy(sql`${s.shopOrder.createdAt} DESC`)
		.limit(100);
	return Promise.all(orders.map((o) => readOrder(db, tenant, o.id, false)));
}

const eff = <T>(fn: () => Promise<T>) =>
	Effect.gen(function* () {
		return yield* toEffect(fn);
	});

export const listVariants = (db: Db, tenant: Tenant, query = '') =>
	eff(() => listVariantsImpl(db, tenant, query));
export const seedDemoStore = (db: Db, tenant: Tenant) => eff(() => seedDemoStoreImpl(db, tenant));
export const createCart = (db: Db, tenant: Tenant, input: Parameters<typeof createCartImpl>[2]) =>
	eff(() => createCartImpl(db, tenant, input));
export const setCartItem = (db: Db, tenant: Tenant, input: Parameters<typeof setCartItemImpl>[2]) =>
	eff(() => setCartItemImpl(db, tenant, input));
export const checkout = (db: Db, tenant: Tenant, input: Parameters<typeof checkoutImpl>[2]) =>
	eff(() => checkoutImpl(db, tenant, input));
export const listOrders = (db: Db, tenant: Tenant) => eff(() => listOrdersImpl(db, tenant));
