import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '#lib/server/db/index.ts';
import { resolveTenant } from '#lib/server/services/tenant.ts';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	const tenant = await resolveTenant(getDb(), locals.user.id);
	if (!tenant) redirect(303, '/onboarding');
	return { tenant };
};
