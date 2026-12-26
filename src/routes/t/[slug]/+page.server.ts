import { error } from '@sveltejs/kit';
import { Effect, Exit, Cause } from 'effect';
import type { PageServerLoad } from './$types';
import { getDb } from '#lib/server/db/index.ts';
import { getPublicTenant } from '#lib/server/services/public-tenant.ts';
import { ServiceError } from '#lib/domain/errors.ts';

export const load: PageServerLoad = async ({ params }) => {
	const exit = await Effect.runPromiseExit(getPublicTenant(getDb(), params.slug));
	if (Exit.isFailure(exit)) {
		const err = Cause.squash(exit.cause);
		if (err instanceof ServiceError && err.code === 'not_found') error(404, 'Not found');
		throw err;
	}
	return { tenant: exit.value };
};
