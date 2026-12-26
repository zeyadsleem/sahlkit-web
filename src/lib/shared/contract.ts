/**
 * Typed oRPC contract (shared Zod schemas) — single source of truth for
 * client↔server. Lives in shared/: never imports DB/server/Svelte code.
 * organization_id is NEVER an input: the server injects it from the session.
 */
import { oc } from '@orpc/contract';
import { z } from 'zod';

export const itemStatus = z.enum(['draft', 'active', 'archived']);
const item = z.object({
	id: z.string(),
	title: z.string(),
	status: itemStatus,
	version: z.number().int(),
	createdAt: z.string(),
	updatedAt: z.string()
});
const tenant = z.object({
	userId: z.string(),
	organizationId: z.string(),
	organizationName: z.string(),
	organizationSlug: z.string(),
	role: z.enum(['owner', 'admin', 'member', 'viewer'])
});

const notificationShape = z.object({
	id: z.string(),
	type: z.string(),
	title: z.string(),
	body: z.string(),
	href: z.string().nullable(),
	read: z.boolean(),
	createdAt: z.string()
});

const bookingShape = z.object({
	id: z.string(),
	customerName: z.string(),
	phone: z.string(),
	serviceName: z.string(),
	startsAt: z.string(),
	endsAt: z.string(),
	timezone: z.string(),
	status: z.enum(['confirmed', 'cancelled', 'completed', 'no_show']),
	version: z.number().int(),
	whatsappLink: z.string().nullable()
});
const variantShape = z.object({
	id: z.string(),
	productId: z.string(),
	productNameAr: z.string(),
	productNameEn: z.string(),
	weightGrams: z.number().int(),
	pricePiasters: z.number().int(),
	priceLabel: z.string(),
	stock: z.number().int(),
	version: z.number().int()
});
const cartShape = z.object({
	id: z.string(),
	status: z.string(),
	version: z.number().int(),
	items: z.array(z.object({ variantId: z.string(), qty: z.number().int() }))
});
const orderShape = z.object({
	id: z.string(),
	totalPiasters: z.number().int(),
	totalLabel: z.string(),
	status: z.string(),
	checkoutNonce: z.string(),
	replayed: z.boolean(),
	whatsappLink: z.string().nullable(),
	items: z.array(
		z.object({
			productName: z.string(),
			weightGrams: z.number().int(),
			unitPricePiasters: z.number().int(),
			qty: z.number().int()
		})
	)
});
const manualPaymentShape = z.object({
	id: z.string(),
	purpose: z.string(),
	customerName: z.string(),
	phone: z.string(),
	method: z.string(),
	amountPiasters: z.number().int(),
	uniqueAmountPiasters: z.number().int(),
	uniqueAmountLabel: z.string(),
	referenceCode: z.string(),
	status: z.enum(['pending', 'proof_submitted', 'approved', 'rejected', 'expired']),
	proofNote: z.string().nullable(),
	activatedAt: z.string().nullable(),
	version: z.number().int(),
	expiresAt: z.string(),
	createdAt: z.string(),
	instructionsAr: z.string(),
	whatsappLink: z.string().nullable()
});
const customerShape = z.object({
	id: z.string(),
	name: z.string(),
	phone: z.string().nullable(),
	email: z.string().nullable(),
	notes: z.string(),
	tags: z.string(),
	version: z.number().int(),
	lastContactAt: z.string().nullable(),
	whatsappLink: z.string().nullable(),
	createdAt: z.string()
});

export const contract = {
	health: oc.output(z.object({ ok: z.boolean(), service: z.string(), time: z.string() })),
	me: oc.output(z.object({ tenant: tenant.nullable(), email: z.string().nullable() })),
	org: {
		create: oc
			.input(z.object({ name: z.string().trim().min(2).max(80) }))
			.output(z.object({ tenant })),
		rename: oc
			.input(z.object({ name: z.string().trim().min(2).max(80) }))
			.output(z.object({ name: z.string() })),
		updateBranding: oc
			.input(
				z.object({
					brandColor: z
						.string()
						.regex(/^#[0-9a-fA-F]{6}$/)
						.optional(),
					whatsappPhone: z.string().trim().max(20).optional(),
					timezone: z.string().trim().max(60).optional(),
					publicEnabled: z.boolean().optional()
				})
			)
			.output(
				z.object({
					slug: z.string(),
					brandColor: z.string().nullable(),
					whatsappPhone: z.string().nullable(),
					timezone: z.string(),
					publicEnabled: z.boolean()
				})
			)
	},
	publicTenant: {
		get: oc.input(z.object({ slug: z.string().trim().min(1).max(80) })).output(
			z.object({
				name: z.string(),
				slug: z.string(),
				brandColor: z.string(),
				whatsappLink: z.string().nullable(),
				timezone: z.string(),
				products: z.array(
					z.object({
						nameAr: z.string(),
						nameEn: z.string(),
						variants: z.array(
							z.object({
								weightGrams: z.number().int(),
								priceLabel: z.string(),
								inStock: z.boolean()
							})
						)
					})
				)
			})
		)
	},
	items: {
		list: oc.output(z.object({ items: z.array(item) })),
		create: oc
			.input(
				z.object({
					title: z.string().trim().min(1).max(200),
					idempotencyKey: z.string().min(8).max(100)
				})
			)
			.output(z.object({ item })),
		transition: oc
			.input(z.object({ id: z.string(), to: itemStatus, expectedVersion: z.number().int().min(1) }))
			.output(z.object({ item }))
	},
	itemsBulk: oc
		.input(z.object({ ids: z.array(z.string()).min(1).max(200), to: itemStatus }))
		.output(z.object({ changed: z.number().int() })),
	members: {
		invite: oc
			.input(
				z.object({
					email: z.email().max(200),
					role: z.enum(['admin', 'member', 'viewer'])
				})
			)
			.output(
				z.object({
					invitationId: z.string(),
					email: z.string(),
					role: z.string(),
					invitePath: z.string()
				})
			),
		invitations: oc.output(
			z.object({
				invitations: z.array(
					z.object({
						id: z.string(),
						email: z.string(),
						role: z.string(),
						status: z.string(),
						expiresAt: z.string(),
						createdAt: z.string()
					})
				)
			})
		),
		revokeInvitation: oc.input(z.object({ id: z.string() })).output(z.object({ id: z.string() })),
		acceptInvitation: oc
			.input(z.object({ token: z.string().min(16).max(200) }))
			.output(z.object({ tenant })),
		changeRole: oc
			.input(
				z.object({
					userId: z.string(),
					role: z.enum(['admin', 'member', 'viewer'])
				})
			)
			.output(z.object({ userId: z.string(), role: z.string() })),
		remove: oc.input(z.object({ userId: z.string() })).output(z.object({ userId: z.string() })),
		list: oc.output(
			z.object({
				members: z.array(
					z.object({
						userId: z.string(),
						role: z.string(),
						name: z.string(),
						email: z.string(),
						createdAt: z.string()
					})
				)
			})
		)
	},
	notifications: {
		list: oc.output(
			z.object({ unread: z.number().int(), notifications: z.array(notificationShape) })
		),
		markRead: oc
			.input(z.object({ id: z.string() }))
			.output(z.object({ id: z.string(), alreadyRead: z.boolean() })),
		markAllRead: oc.output(z.object({ marked: z.number().int() })),
		preferences: oc.output(z.object({ inAppEnabled: z.boolean(), emailEnabled: z.boolean() })),
		setPreferences: oc
			.input(z.object({ inAppEnabled: z.boolean(), emailEnabled: z.boolean() }))
			.output(z.object({ inAppEnabled: z.boolean(), emailEnabled: z.boolean() }))
	},
	admin: {
		overview: oc.output(
			z.object({
				kpis: z.object({
					itemsTotal: z.number().int(),
					itemsActive: z.number().int(),
					itemsDraft: z.number().int(),
					itemsArchived: z.number().int(),
					members: z.number().int(),
					pendingInvites: z.number().int(),
					outboxPending: z.number().int(),
					outboxDead: z.number().int()
				}),
				series: z.array(
					z.object({
						day: z.string(),
						label: z.string(),
						items: z.number().int(),
						events: z.number().int()
					})
				),
				audit: z.array(
					z.object({
						id: z.string(),
						action: z.string(),
						entity: z.string(),
						entityId: z.string(),
						actor: z.string(),
						createdAt: z.string()
					})
				)
			})
		),
		exportItems: oc.output(z.object({ filename: z.string(), csv: z.string() })),
		drainOutbox: oc.output(
			z.object({
				claimed: z.number().int(),
				sent: z.number().int(),
				skippedLog: z.number().int(),
				retried: z.number().int(),
				dead: z.number().int()
			})
		)
	},
	search: {
		query: oc.input(z.object({ q: z.string().trim().max(100) })).output(
			z.object({
				items: z.array(z.object({ id: z.string(), title: z.string(), status: z.string() })),
				members: z.array(
					z.object({
						userId: z.string(),
						role: z.string(),
						name: z.string(),
						email: z.string()
					})
				),
				notifications: z.array(
					z.object({
						id: z.string(),
						title: z.string(),
						href: z.string().nullable()
					})
				)
			})
		)
	},
	examples: {
		booking: {
			slots: oc
				.input(
					z.object({
						date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
						timezone: z.string().max(60).default('Africa/Cairo')
					})
				)
				.output(
					z.object({
						slots: z.array(
							z.object({
								startsAt: z.string(),
								endsAt: z.string(),
								label: z.string(),
								timezone: z.string()
							})
						)
					})
				),
			create: oc
				.input(
					z.object({
						customerName: z.string().trim().min(1).max(120),
						phone: z.string().trim().min(7).max(20),
						serviceName: z.string().trim().max(120).optional(),
						startsAt: z.string().min(10).max(40),
						durationMinutes: z.number().int().min(5).max(480).optional(),
						timezone: z.string().max(60).optional()
					})
				)
				.output(z.object({ booking: bookingShape })),
			transition: oc
				.input(
					z.object({
						id: z.string(),
						to: z.enum(['cancelled', 'completed', 'no_show']),
						expectedVersion: z.number().int().min(1)
					})
				)
				.output(z.object({ booking: bookingShape })),
			list: oc
				.input(
					z
						.object({
							day: z
								.string()
								.regex(/^\d{4}-\d{2}-\d{2}$/)
								.optional()
						})
						.optional()
				)
				.output(z.object({ bookings: z.array(bookingShape) }))
		},
		store: {
			seedDemo: oc.output(z.object({ seeded: z.boolean() })),
			variants: oc
				.input(z.object({ q: z.string().trim().max(100).default('') }).optional())
				.output(z.object({ variants: z.array(variantShape) })),
			createCart: oc
				.input(
					z.object({
						customerName: z.string().trim().max(120).optional(),
						phone: z.string().trim().max(20).optional()
					})
				)
				.output(z.object({ cart: cartShape })),
			setCartItem: oc
				.input(
					z.object({
						cartId: z.string(),
						variantId: z.string(),
						qty: z.number().int().min(0).max(999),
						expectedVersion: z.number().int().min(1)
					})
				)
				.output(z.object({ cart: cartShape })),
			checkout: oc
				.input(
					z.object({
						cartId: z.string(),
						expectedVersion: z.number().int().min(1),
						checkoutNonce: z.string().min(8).max(100)
					})
				)
				.output(z.object({ order: orderShape })),
			orders: oc.output(z.object({ orders: z.array(orderShape) }))
		}
	},
	manualPayments: {
		create: oc
			.input(
				z.object({
					purpose: z.string().trim().min(1).max(200),
					amountPiasters: z.number().int().positive().max(100_000_000),
					method: z.enum(['instapay', 'wallet', 'cash']).optional(),
					customerName: z.string().trim().max(120).optional(),
					phone: z.string().trim().max(20).optional()
				})
			)
			.output(z.object({ payment: manualPaymentShape })),
		submitProof: oc
			.input(
				z.object({
					id: z.string(),
					proofNote: z.string().trim().min(1).max(500),
					proofUrl: z.string().url().max(500).optional()
				})
			)
			.output(z.object({ payment: manualPaymentShape })),
		review: oc
			.input(
				z.object({
					id: z.string(),
					decision: z.enum(['approved', 'rejected']),
					expectedVersion: z.number().int().min(1),
					receivedAmountPiasters: z.number().int().positive().optional(),
					reviewNote: z.string().trim().max(500).optional()
				})
			)
			.output(z.object({ payment: manualPaymentShape })),
		list: oc.output(z.object({ payments: z.array(manualPaymentShape) }))
	},
	crm: {
		list: oc
			.input(z.object({ q: z.string().trim().max(100).default('') }).optional())
			.output(z.object({ customers: z.array(customerShape) })),
		upsert: oc
			.input(
				z.object({
					name: z.string().trim().min(1).max(120),
					phone: z.string().trim().max(20).optional(),
					email: z.email().max(200).optional(),
					notes: z.string().trim().max(1000).optional(),
					tags: z.string().trim().max(200).optional()
				})
			)
			.output(z.object({ customer: customerShape })),
		touch: oc
			.input(
				z.object({
					id: z.string(),
					expectedVersion: z.number().int().min(1),
					notes: z.string().trim().max(1000).optional()
				})
			)
			.output(z.object({ customer: customerShape }))
	},
	whatsapp: {
		claimReminder: oc
			.input(
				z.object({
					phone: z.string().trim().min(7).max(20),
					template: z.enum([
						'booking_confirmed',
						'booking_reminder',
						'booking_cancelled',
						'order_received',
						'payment_instructions',
						'payment_approved'
					]),
					locale: z.enum(['ar', 'en']).default('ar'),
					vars: z
						.object({
							name: z.string().max(120).optional(),
							when: z.string().max(120).optional(),
							service: z.string().max(120).optional(),
							amount: z.string().max(60).optional(),
							reference: z.string().max(60).optional(),
							order: z.string().max(60).optional()
						})
						.default({})
				})
			)
			.output(
				z.object({
					claimed: z.boolean(),
					dayKey: z.string(),
					message: z.string(),
					link: z.string().nullable()
				})
			)
	},
	billing: {
		status: oc.output(
			z.object({
				mode: z.enum(['none', 'manual', 'mor']),
				configured: z.boolean(),
				/** True only when a real hosted driver can issue a checkoutUrl. */
				hostedReady: z.boolean()
			})
		),
		// Discriminated by status: `hosted` without a checkoutUrl is a
		// contract violation and fails output validation, never reaches UI.
		checkout: oc.input(z.object({ amountEgp: z.number().positive().max(1_000_000) })).output(
			z.discriminatedUnion('status', [
				z.object({
					mode: z.enum(['none', 'manual', 'mor']),
					status: z.literal('hosted'),
					reference: z.string(),
					checkoutUrl: z.string().url(),
					instructions: z.string().optional()
				}),
				z.object({
					mode: z.enum(['none', 'manual', 'mor']),
					status: z.enum(['disabled', 'manual_pending']),
					reference: z.string(),
					instructions: z.string(),
					degradedReason: z.string().optional()
				})
			])
		)
	}
};
export type Contract = typeof contract;
