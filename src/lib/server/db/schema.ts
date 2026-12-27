import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/* Better Auth core tables (sqlite shape). */
export const user = sqliteTable('user', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
	image: text('image'),
	// Better Auth admin + twoFactor plugin fields (nullable/defaulted: the
	// 0001 migration is additive, existing accounts keep working).
	role: text('role'),
	banned: integer('banned', { mode: 'boolean' }).default(false),
	banReason: text('ban_reason'),
	banExpires: integer('ban_expires', { mode: 'timestamp_ms' }),
	twoFactorEnabled: integer('two_factor_enabled', { mode: 'boolean' }).default(false),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});
export const session = sqliteTable(
	'session',
	{
		id: text('id').primaryKey(),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		token: text('token').notNull().unique(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		impersonatedBy: text('impersonated_by'),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' })
	},
	(t) => [index('session_user_idx').on(t.userId)]
);
export const account = sqliteTable(
	'account',
	{
		id: text('id').primaryKey(),
		accountId: text('account_id').notNull(),
		providerId: text('provider_id').notNull(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
		refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
		scope: text('scope'),
		password: text('password'),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('account_user_idx').on(t.userId)]
);
export const verification = sqliteTable('verification', {
	id: text('id').primaryKey(),
	identifier: text('identifier').notNull(),
	value: text('value').notNull(),
	expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
});

/* Multi-tenant: every app table carries organization_id, indexes/uniques
   start with it, and services inject it from the session membership —
   never from client input. D1 has no RLS, so cross-tenant tests are CI. */
export const organization = sqliteTable('organization', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	slug: text('slug').notNull().unique(),
	logo: text('logo'),
	// Public tenant page (/t/[slug]) branding + booking timezone + WhatsApp.
	brandColor: text('brand_color'),
	whatsappPhone: text('whatsapp_phone'),
	timezone: text('timezone').notNull().default('Africa/Cairo'),
	publicEnabled: integer('public_enabled', { mode: 'boolean' }).notNull().default(true),
	metadata: text('metadata'),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});
export const membership = sqliteTable(
	'membership',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		role: text('role').notNull().default('member'),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [
		uniqueIndex('membership_org_user_uq').on(t.organizationId, t.userId),
		// Phase 1: one organization per user (tenant resolves unambiguously
		// from the session). Drop this index when org-switching lands.
		uniqueIndex('membership_user_uq').on(t.userId)
	]
);

/* Example dashboard resource. version = CAS guard for transitions. */
export const item = sqliteTable(
	'item',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		status: text('status').notNull().default('draft'),
		version: integer('version').notNull().default(1),
		createdBy: text('created_by').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('item_org_status_idx').on(t.organizationId, t.status)]
);

/* Idempotency: unique (organization_id, key); fingerprint detects payload
   reuse with different data (409), replay returns the original result. */
export const idempotencyKey = sqliteTable(
	'idempotency_key',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		key: text('key').notNull(),
		fingerprint: text('fingerprint').notNull(),
		resultJson: text('result_json').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [uniqueIndex('idem_org_key_uq').on(t.organizationId, t.key)]
);

export const auditLog = sqliteTable(
	'audit_log',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		actorId: text('actor_id').notNull(),
		action: text('action').notNull(),
		entity: text('entity').notNull(),
		entityId: text('entity_id').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('audit_org_created_idx').on(t.organizationId, t.createdAt)]
);

/* Outbox for email/notifications: atomic claim + lease when a worker drains
   it; stable id lets receivers dedupe. Drainer: services/outbox.ts (claim/lease, bounded retries). */
export const outbox = sqliteTable(
	'outbox',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		type: text('type').notNull(),
		payloadJson: text('payload_json').notNull(),
		status: text('status').notNull().default('pending'),
		attempts: integer('attempts').notNull().default(0),
		leaseUntil: integer('lease_until', { mode: 'timestamp_ms' }),
		leaseToken: text('lease_token'),
		nextAttemptAt: integer('next_attempt_at', { mode: 'timestamp_ms' }),
		lastError: text('last_error'),
		sentAt: integer('sent_at', { mode: 'timestamp_ms' }),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [
		index('outbox_status_idx').on(t.status, t.createdAt),
		index('outbox_org_status_idx').on(t.organizationId, t.status)
	]
);

/* Better Auth twoFactor plugin table. */
export const twoFactor = sqliteTable(
	'two_factor',
	{
		id: text('id').primaryKey(),
		secret: text('secret').notNull(),
		backupCodes: text('backup_codes').notNull(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		verified: integer('verified', { mode: 'boolean' }).default(true),
		failedVerificationCount: integer('failed_verification_count').default(0),
		lockedUntil: integer('locked_until', { mode: 'timestamp_ms' })
	},
	(t) => [index('two_factor_user_idx').on(t.userId)]
);

/* Better Auth apiKey plugin table (@better-auth/api-key). */
export const apikey = sqliteTable('apikey', {
	id: text('id').primaryKey(),
	configId: text('config_id').notNull().default('default'),
	name: text('name'),
	start: text('start'),
	referenceId: text('reference_id').notNull(),
	prefix: text('prefix'),
	key: text('key').notNull(),
	refillInterval: integer('refill_interval'),
	refillAmount: integer('refill_amount'),
	lastRefillAt: integer('last_refill_at', { mode: 'timestamp_ms' }),
	enabled: integer('enabled', { mode: 'boolean' }).default(true),
	rateLimitEnabled: integer('rate_limit_enabled', { mode: 'boolean' }).default(true),
	rateLimitTimeWindow: integer('rate_limit_time_window'),
	rateLimitMax: integer('rate_limit_max'),
	requestCount: integer('request_count').default(0),
	remaining: integer('remaining'),
	lastRequest: integer('last_request', { mode: 'timestamp_ms' }),
	expiresAt: integer('expires_at', { mode: 'timestamp_ms' }),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
	permissions: text('permissions'),
	metadata: text('metadata')
});

/* Member invitations: token stored hashed, single-use conditional claim.
   Partial unique index (one pending invite per org+email) lives in SQL. */
export const invitation = sqliteTable(
	'invitation',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		email: text('email').notNull(),
		role: text('role').notNull().default('member'),
		tokenHash: text('token_hash').notNull().unique(),
		status: text('status').notNull().default('pending'),
		invitedBy: text('invited_by').notNull(),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		acceptedAt: integer('accepted_at', { mode: 'timestamp_ms' }),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('invitation_org_status_idx').on(t.organizationId, t.status)]
);

/* Notifications layer 1: DB inbox is the source of truth (toast is layer 2,
   outbox email layer 3). dedupe_key makes producer retries idempotent. */
export const notification = sqliteTable(
	'notification',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		type: text('type').notNull(),
		title: text('title').notNull(),
		body: text('body').notNull().default(''),
		href: text('href'),
		dedupeKey: text('dedupe_key').unique(),
		readAt: integer('read_at', { mode: 'timestamp_ms' }),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [
		index('notification_user_read_idx').on(t.userId, t.readAt, t.createdAt),
		index('notification_org_created_idx').on(t.organizationId, t.createdAt)
	]
);

export const notificationPreference = sqliteTable('notification_preference', {
	userId: text('user_id')
		.primaryKey()
		.references(() => user.id, { onDelete: 'cascade' }),
	inAppEnabled: integer('in_app_enabled', { mode: 'boolean' }).notNull().default(true),
	emailEnabled: integer('email_enabled', { mode: 'boolean' }).notNull().default(true),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

/* Atomic fixed-window rate limit counters (login etc.). The increment and
   its bound live in one SQL statement — never read-then-write. */
export const rateLimit = sqliteTable('rate_limit', {
	key: text('key').primaryKey(),
	count: integer('count').notNull().default(0),
	windowStart: integer('window_start', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

/* ------------------------------------------------------------------ */
/* P0 examples (deletable — see docs/examples.md): booking + store,    */
/* manual payments, light CRM, WhatsApp reminder claims. Every table   */
/* carries organization_id; guards live in SQL (partial uniques, CAS). */
/* ------------------------------------------------------------------ */

/** Light CRM: one row per customer per org; phone is the natural key. */
export const customer = sqliteTable(
	'customer',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		phone: text('phone'),
		email: text('email'),
		notes: text('notes').notNull().default(''),
		tags: text('tags').notNull().default(''),
		version: integer('version').notNull().default(1),
		lastContactAt: integer('last_contact_at', { mode: 'timestamp_ms' }),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [
		index('customer_org_idx').on(t.organizationId, t.createdAt),
		uniqueIndex('customer_org_phone_uq').on(t.organizationId, t.phone)
	]
);

/**
 * Booking example. Slot claim = partial unique index in SQL
 * (organization_id, starts_at) WHERE status='confirmed' — two simultaneous
 * bookings for one slot: exactly one INSERT lands. Cancel is a conditional
 * UPDATE (status+version), freeing the slot for rebooking.
 */
export const booking = sqliteTable(
	'booking',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		customerId: text('customer_id'),
		customerName: text('customer_name').notNull(),
		phone: text('phone').notNull(),
		serviceName: text('service_name').notNull().default(''),
		// Public guest booking (0004): provider-scoped slot claim + idempotency.
		serviceId: text('service_id'),
		providerId: text('provider_id'),
		pricePiasters: integer('price_piasters').notNull().default(0),
		paidPiasters: integer('paid_piasters').notNull().default(0),
		idempotencyKey: text('idempotency_key'),
		startsAt: integer('starts_at', { mode: 'timestamp_ms' }).notNull(),
		endsAt: integer('ends_at', { mode: 'timestamp_ms' }).notNull(),
		timezone: text('timezone').notNull().default('Africa/Cairo'),
		status: text('status').notNull().default('confirmed'),
		version: integer('version').notNull().default(1),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('booking_org_start_idx').on(t.organizationId, t.startsAt)]
);

/** Store example: variants are separate rows per weight (250/500/1000g). */
export const product = sqliteTable(
	'product',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		nameAr: text('name_ar').notNull(),
		nameEn: text('name_en').notNull().default(''),
		active: integer('active', { mode: 'boolean' }).notNull().default(true),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('product_org_idx').on(t.organizationId, t.active)]
);

export const productVariant = sqliteTable(
	'product_variant',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		productId: text('product_id')
			.notNull()
			.references(() => product.id, { onDelete: 'cascade' }),
		/** Separate sellable weight, e.g. 250 / 500 / 1000 grams. */
		weightGrams: integer('weight_grams').notNull(),
		pricePiasters: integer('price_piasters').notNull(),
		stock: integer('stock').notNull().default(0),
		version: integer('version').notNull().default(1),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [
		uniqueIndex('variant_product_weight_uq').on(t.productId, t.weightGrams),
		index('variant_org_idx').on(t.organizationId)
	]
);

/** Versioned cart: every mutation CAS-bumps version; stale writer = 409. */
export const cart = sqliteTable(
	'cart',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		customerName: text('customer_name').notNull().default(''),
		phone: text('phone').notNull().default(''),
		status: text('status').notNull().default('open'),
		version: integer('version').notNull().default(1),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('cart_org_status_idx').on(t.organizationId, t.status)]
);

export const cartItem = sqliteTable(
	'cart_item',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		cartId: text('cart_id')
			.notNull()
			.references(() => cart.id, { onDelete: 'cascade' }),
		variantId: text('variant_id').notNull(),
		qty: integer('qty').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [
		uniqueIndex('cart_item_cart_variant_uq').on(t.cartId, t.variantId),
		index('cart_item_org_idx').on(t.organizationId, t.cartId)
	]
);

/**
 * Order: checkout_nonce unique per org — replaying checkout (lost response,
 * double tap) returns the original order, never a second stock decrement.
 */
export const shopOrder = sqliteTable(
	'shop_order',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		cartId: text('cart_id').notNull(),
		customerName: text('customer_name').notNull().default(''),
		phone: text('phone').notNull().default(''),
		totalPiasters: integer('total_piasters').notNull(),
		status: text('status').notNull().default('pending'),
		checkoutNonce: text('checkout_nonce').notNull(),
		version: integer('version').notNull().default(1),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [
		uniqueIndex('order_org_nonce_uq').on(t.organizationId, t.checkoutNonce),
		index('order_org_created_idx').on(t.organizationId, t.createdAt)
	]
);

export const shopOrderItem = sqliteTable(
	'shop_order_item',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		orderId: text('order_id')
			.notNull()
			.references(() => shopOrder.id, { onDelete: 'cascade' }),
		variantId: text('variant_id').notNull(),
		productName: text('product_name').notNull(),
		weightGrams: integer('weight_grams').notNull(),
		unitPricePiasters: integer('unit_price_piasters').notNull(),
		qty: integer('qty').notNull()
	},
	(t) => [
		index('order_item_org_order_idx').on(t.organizationId, t.orderId),
		index('order_item_order_idx').on(t.orderId)
	]
);

/**
 * Manual payment (InstaPay/wallet): unique amount with cents + reference
 * code, proof submission, human approve/reject as conditional claim.
 * A screenshot alone NEVER activates: proof only moves pending →
 * proof_submitted; activation happens in the approve claim, by a reviewer
 * who confirms the received amount equals unique_amount_piasters.
 * Partial unique (org, unique_amount) WHERE status IN pending/proof lives
 * in SQL so two pending payments never share matchable cents.
 */
export const manualPayment = sqliteTable(
	'manual_payment',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		purpose: text('purpose').notNull(),
		customerName: text('customer_name').notNull().default(''),
		phone: text('phone').notNull().default(''),
		method: text('method').notNull().default('instapay'),
		amountPiasters: integer('amount_piasters').notNull(),
		uniqueAmountPiasters: integer('unique_amount_piasters').notNull(),
		referenceCode: text('reference_code').notNull(),
		status: text('status').notNull().default('pending'),
		proofNote: text('proof_note'),
		proofUrl: text('proof_url'),
		submittedAt: integer('submitted_at', { mode: 'timestamp_ms' }),
		reviewedBy: text('reviewed_by'),
		reviewedAt: integer('reviewed_at', { mode: 'timestamp_ms' }),
		reviewNote: text('review_note'),
		activatedAt: integer('activated_at', { mode: 'timestamp_ms' }),
		version: integer('version').notNull().default(1),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [
		uniqueIndex('manual_payment_reference_uq').on(t.referenceCode),
		index('manual_payment_org_status_idx').on(t.organizationId, t.status, t.createdAt)
	]
);

/** WhatsApp reminder claim: at most one reminder per phone per tenant-day. */
export const reminderClaim = sqliteTable(
	'reminder_claim',
	{
		id: text('id').primaryKey(),
		organizationId: text('organization_id').notNull(),
		phone: text('phone').notNull(),
		kind: text('kind').notNull(),
		dayKey: text('day_key').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [uniqueIndex('reminder_claim_uq').on(t.organizationId, t.phone, t.kind, t.dayKey)]
);
