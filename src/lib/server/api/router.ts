/** oRPC router implementing the shared contract. Auth fails closed. */
import { implement, ORPCError } from '@orpc/server';
import { Cause, Effect, Exit } from 'effect';
import { contract } from '../../shared/contract';
import type { Db } from '../db';
import { getAuth, type Auth } from '../auth';
import { getEnv, parsedEnv } from '../env';
import {
	resolveTenant,
	requirePermission,
	type ServiceFailure,
	type Tenant
} from '../services/tenant';
import { ServiceError } from '../../domain/errors';
import { createItem, listItems, listMembers, transitionItem } from '../services/items';
import { createOrganization } from '../services/org';
import {
	acceptInvitation,
	changeMemberRole,
	inviteMember,
	listInvitations,
	removeMember,
	renameOrganization,
	revokeInvitation
} from '../services/members';
import {
	getNotificationPreferences,
	listNotifications,
	markAllNotificationsRead,
	markNotificationRead,
	setNotificationPreferences
} from '../services/notifications';
import { drainOutbox } from '../services/outbox';
import {
	adminOverview,
	bulkTransitionItems,
	exportItemsCsv,
	globalSearch
} from '../services/admin';
import { createPaymentAdapter } from '../adapters/payments';
import {
	createBooking,
	listBookings,
	listSlots,
	transitionBooking
} from '../services/examples/booking';
import {
	checkout,
	createCart,
	listOrders,
	listVariants,
	seedDemoStore,
	setCartItem
} from '../services/examples/store';
import {
	createManualPayment,
	listManualPayments,
	reviewManualPayment,
	submitManualProof
} from '../services/manual-payments';
import { listCustomers, touchCustomer, upsertCustomer } from '../services/crm';
import { getPublicTenant, updateBranding } from '../services/public-tenant';
import { claimWhatsappReminder } from '../services/whatsapp';
import { logEvent } from '../observability';

export interface RpcContext {
	db: Db;
	headers: Headers;
	requestId: string;
	/** Injectable for integration tests (in-memory DB); defaults to getAuth(db). */
	auth?: Auth;
}
const os = implement(contract).$context<RpcContext>();

async function requireUser(ctx: RpcContext) {
	let session;
	try {
		session = await (ctx.auth ?? getAuth(ctx.db)).api.getSession({ headers: ctx.headers });
	} catch (err) {
		return mapError(err, ctx.requestId);
	}
	if (!session) throw new ORPCError('UNAUTHORIZED', { message: 'unauthorized' });
	return session.user;
}
async function requireTenant(ctx: RpcContext): Promise<Tenant> {
	const user = await requireUser(ctx);
	let tenant: Tenant | null;
	try {
		tenant = await resolveTenant(ctx.db, user.id);
	} catch (err) {
		return mapError(err, ctx.requestId);
	}
	if (!tenant) throw new ORPCError('FORBIDDEN', { message: 'no_organization' });
	return tenant;
}
const errorCodeMap = {
	forbidden: 'FORBIDDEN',
	not_found: 'NOT_FOUND',
	unauthorized: 'UNAUTHORIZED',
	conflict: 'CONFLICT',
	stale: 'CONFLICT',
	invalid: 'BAD_REQUEST',
	rate_limited: 'TOO_MANY_REQUESTS',
	internal: 'INTERNAL_SERVER_ERROR'
} as const;
/**
 * Error boundary: domain (ServiceError) messages are client-safe by
 * construction and pass through; infrastructure failures — InternalError
 * or anything unexpected (DB/driver/network) — are logged server-side
 * with the requestId and answered with a generic INTERNAL_SERVER_ERROR.
 * Raw driver text never reaches the client.
 */
function mapError(err: unknown, requestId?: string): never {
	if (err instanceof ORPCError) throw err;
	if (err instanceof ServiceError && err.code !== 'internal') {
		throw new ORPCError(errorCodeMap[err.code], { message: err.message });
	}
	logEvent('error', 'rpc.internal_error', {
		request_id: requestId,
		error: err instanceof ServiceError ? (err.cause ?? err) : err
	});
	throw new ORPCError('INTERNAL_SERVER_ERROR', { message: 'internal error' });
}
/** Boundary: run the service Effect once, map typed errors to oRPC. */
async function guard<T>(requestId: string, effect: Effect.Effect<T, ServiceFailure>): Promise<T> {
	const exit = await Effect.runPromiseExit(effect);
	if (Exit.isSuccess(exit)) return exit.value;
	return mapError(Cause.squash(exit.cause), requestId);
}

/** requirePermission throws ServiceError; map it like guard() does (403, not 500). */
function permit(
	requestId: string,
	tenant: Tenant,
	permission: Parameters<typeof requirePermission>[1]
) {
	try {
		requirePermission(tenant, permission);
	} catch (err) {
		mapError(err, requestId);
	}
}

export const rpcRouter = os.router({
	health: os.health.handler(() => ({
		ok: true,
		service: 'sahlkit-api',
		time: new Date().toISOString()
	})),
	me: os.me.handler(async ({ context }) => {
		try {
			const session = await (context.auth ?? getAuth(context.db)).api.getSession({
				headers: context.headers
			});
			if (!session) return { tenant: null, email: null };
			const tenant = await resolveTenant(context.db, session.user.id);
			return { tenant, email: session.user.email };
		} catch (err) {
			return mapError(err, context.requestId);
		}
	}),
	org: {
		create: os.org.create.handler(async ({ input, context }) => {
			const user = await requireUser(context);
			const tenant = await guard(
				context.requestId,
				createOrganization(context.db, user.id, input.name)
			);
			return { tenant };
		}),
		rename: os.org.rename.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, renameOrganization(context.db, tenant, input.name));
		}),
		updateBranding: os.org.updateBranding.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, updateBranding(context.db, tenant, input));
		})
	},
	publicTenant: {
		// Slug-scoped public read (brand-safe fields only); no session needed.
		get: os.publicTenant.get.handler(async ({ input, context }) =>
			guard(context.requestId, getPublicTenant(context.db, input.slug))
		)
	},
	examples: {
		booking: {
			slots: os.examples.booking.slots.handler(async ({ input, context }) => {
				await requireTenant(context);
				try {
					return { slots: listSlots(input) };
				} catch (err) {
					return mapError(err, context.requestId);
				}
			}),
			create: os.examples.booking.create.handler(async ({ input, context }) => {
				const tenant = await requireTenant(context);
				return {
					booking: await guard(context.requestId, createBooking(context.db, tenant, input))
				};
			}),
			transition: os.examples.booking.transition.handler(async ({ input, context }) => {
				const tenant = await requireTenant(context);
				return {
					booking: await guard(context.requestId, transitionBooking(context.db, tenant, input))
				};
			}),
			list: os.examples.booking.list.handler(async ({ input, context }) => {
				const tenant = await requireTenant(context);
				return {
					bookings: await guard(context.requestId, listBookings(context.db, tenant, input?.day))
				};
			})
		},
		store: {
			seedDemo: os.examples.store.seedDemo.handler(async ({ context }) => {
				const tenant = await requireTenant(context);
				return guard(context.requestId, seedDemoStore(context.db, tenant));
			}),
			variants: os.examples.store.variants.handler(async ({ input, context }) => {
				const tenant = await requireTenant(context);
				return {
					variants: await guard(context.requestId, listVariants(context.db, tenant, input?.q ?? ''))
				};
			}),
			createCart: os.examples.store.createCart.handler(async ({ input, context }) => {
				const tenant = await requireTenant(context);
				return { cart: await guard(context.requestId, createCart(context.db, tenant, input)) };
			}),
			setCartItem: os.examples.store.setCartItem.handler(async ({ input, context }) => {
				const tenant = await requireTenant(context);
				return { cart: await guard(context.requestId, setCartItem(context.db, tenant, input)) };
			}),
			checkout: os.examples.store.checkout.handler(async ({ input, context }) => {
				const tenant = await requireTenant(context);
				return { order: await guard(context.requestId, checkout(context.db, tenant, input)) };
			}),
			orders: os.examples.store.orders.handler(async ({ context }) => {
				const tenant = await requireTenant(context);
				return { orders: await guard(context.requestId, listOrders(context.db, tenant)) };
			})
		}
	},
	manualPayments: {
		create: os.manualPayments.create.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return {
				payment: await guard(context.requestId, createManualPayment(context.db, tenant, input))
			};
		}),
		submitProof: os.manualPayments.submitProof.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return {
				payment: await guard(context.requestId, submitManualProof(context.db, tenant, input))
			};
		}),
		review: os.manualPayments.review.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return {
				payment: await guard(context.requestId, reviewManualPayment(context.db, tenant, input))
			};
		}),
		list: os.manualPayments.list.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return { payments: await guard(context.requestId, listManualPayments(context.db, tenant)) };
		})
	},
	crm: {
		list: os.crm.list.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return {
				customers: await guard(context.requestId, listCustomers(context.db, tenant, input?.q ?? ''))
			};
		}),
		upsert: os.crm.upsert.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return {
				customer: await guard(context.requestId, upsertCustomer(context.db, tenant, input))
			};
		}),
		touch: os.crm.touch.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return { customer: await guard(context.requestId, touchCustomer(context.db, tenant, input)) };
		})
	},
	whatsapp: {
		claimReminder: os.whatsapp.claimReminder.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, claimWhatsappReminder(context.db, tenant, input));
		})
	},
	items: {
		list: os.items.list.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return { items: await guard(context.requestId, listItems(context.db, tenant)) };
		}),
		create: os.items.create.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return { item: await guard(context.requestId, createItem(context.db, tenant, input)) };
		}),
		transition: os.items.transition.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return { item: await guard(context.requestId, transitionItem(context.db, tenant, input)) };
		})
	},
	itemsBulk: os.itemsBulk.handler(async ({ input, context }) => {
		const tenant = await requireTenant(context);
		return guard(context.requestId, bulkTransitionItems(context.db, tenant, input));
	}),
	members: {
		list: os.members.list.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return { members: await guard(context.requestId, listMembers(context.db, tenant)) };
		}),
		invite: os.members.invite.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			const baseUrl = parsedEnv().BETTER_AUTH_URL ?? 'http://localhost:5173';
			return guard(context.requestId, inviteMember(context.db, tenant, { ...input, baseUrl }));
		}),
		invitations: os.members.invitations.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return { invitations: await guard(context.requestId, listInvitations(context.db, tenant)) };
		}),
		revokeInvitation: os.members.revokeInvitation.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, revokeInvitation(context.db, tenant, input.id));
		}),
		acceptInvitation: os.members.acceptInvitation.handler(async ({ input, context }) => {
			const user = await requireUser(context);
			const tenant = await guard(
				context.requestId,
				acceptInvitation(context.db, { id: user.id, email: user.email }, input.token)
			);
			return { tenant };
		}),
		changeRole: os.members.changeRole.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, changeMemberRole(context.db, tenant, input));
		}),
		remove: os.members.remove.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, removeMember(context.db, tenant, input.userId));
		})
	},
	notifications: {
		list: os.notifications.list.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, listNotifications(context.db, tenant));
		}),
		markRead: os.notifications.markRead.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, markNotificationRead(context.db, tenant, input.id));
		}),
		markAllRead: os.notifications.markAllRead.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, markAllNotificationsRead(context.db, tenant));
		}),
		preferences: os.notifications.preferences.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, getNotificationPreferences(context.db, tenant));
		}),
		setPreferences: os.notifications.setPreferences.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, setNotificationPreferences(context.db, tenant, input));
		})
	},
	admin: {
		overview: os.admin.overview.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, adminOverview(context.db, tenant));
		}),
		exportItems: os.admin.exportItems.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, exportItemsCsv(context.db, tenant));
		}),
		drainOutbox: os.admin.drainOutbox.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			permit(context.requestId, tenant, 'admin:read');
			return guard(context.requestId, drainOutbox(context.db, getEnv()));
		})
	},
	search: {
		query: os.search.query.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			return guard(context.requestId, globalSearch(context.db, tenant, input.q));
		})
	},
	billing: {
		status: os.billing.status.handler(async ({ context }) => {
			const tenant = await requireTenant(context);
			permit(context.requestId, tenant, 'billing:read');
			let adapter;
			try {
				adapter = createPaymentAdapter(getEnv());
			} catch (err) {
				return mapError(err, context.requestId);
			}
			// `configured` means checkout can actually complete as configured:
			// manual always can (human approval); mor only with a wired
			// hosted driver — a provider key alone does not count.
			return {
				mode: adapter.mode,
				configured: adapter.mode === 'manual' || adapter.hostedReady,
				hostedReady: adapter.hostedReady
			};
		}),
		checkout: os.billing.checkout.handler(async ({ input, context }) => {
			const tenant = await requireTenant(context);
			permit(context.requestId, tenant, 'billing:write');
			try {
				const adapter = createPaymentAdapter(getEnv());
				return await adapter.checkout({
					organizationId: tenant.organizationId,
					amountEgp: input.amountEgp
				});
			} catch (err) {
				return mapError(err, context.requestId);
			}
		})
	}
});
