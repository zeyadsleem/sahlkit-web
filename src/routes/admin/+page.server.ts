import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '#lib/server/db/index.ts';
import { resolveTenant } from '#lib/server/services/tenant.ts';
import { Effect } from 'effect';
import { listItems } from '#lib/server/services/items.ts';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	const db = getDb();
	const tenant = await resolveTenant(db, locals.user.id);
	if (!tenant) redirect(303, '/onboarding');
	return { tenant, items: await Effect.runPromise(listItems(db, tenant)) };
};
