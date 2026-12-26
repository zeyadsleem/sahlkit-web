import { redirect } from '@sveltejs/kit';
import { Effect } from 'effect';
import type { PageServerLoad } from './$types';
import { getDb } from '#lib/server/db/index.ts';
import { resolveTenant } from '#lib/server/services/tenant.ts';
import { listBookings } from '#lib/server/services/examples/booking.ts';
import { listOrders, listVariants } from '#lib/server/services/examples/store.ts';
import { listManualPayments } from '#lib/server/services/manual-payments.ts';
import { listCustomers } from '#lib/server/services/crm.ts';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	const db = getDb();
	const tenant = await resolveTenant(db, locals.user.id);
	if (!tenant) redirect(303, '/onboarding');
	const [bookings, variants, orders, payments, customers] = await Promise.all([
		Effect.runPromise(listBookings(db, tenant)),
		Effect.runPromise(listVariants(db, tenant)),
		Effect.runPromise(listOrders(db, tenant)),
		Effect.runPromise(listManualPayments(db, tenant)),
		Effect.runPromise(listCustomers(db, tenant))
	]);
	return { tenant, bookings, variants, orders, payments, customers };
};
