import { fail, redirect } from '@sveltejs/kit';
import { superValidate, message } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { getDb } from '#lib/server/db/index.ts';
import { resolveTenant } from '#lib/server/services/tenant.ts';
import { getAuth } from '#lib/server/auth.ts';

const profileSchema = z.object({
	name: z.string().trim().min(2).max(80)
});

export const load: PageServerLoad = async ({ locals, request }) => {
	if (!locals.user) redirect(303, '/login');
	const tenant = await resolveTenant(getDb(), locals.user.id);
	const form = await superValidate({ name: locals.user.name }, zod4(profileSchema));
	let sessions: {
		id: string;
		createdAt: string;
		expiresAt: string;
		ipAddress: string | null;
		userAgent: string | null;
		current: boolean;
	}[] = [];
	try {
		const list = await getAuth().api.listSessions({ headers: request.headers });
		sessions = list.map((s) => ({
			id: s.token,
			createdAt: new Date(s.createdAt).toISOString(),
			expiresAt: new Date(s.expiresAt).toISOString(),
			ipAddress: s.ipAddress ?? null,
			userAgent: s.userAgent ?? null,
			current: s.id === locals.session?.id
		}));
	} catch {
		sessions = [];
	}
	return {
		form,
		user: {
			name: locals.user.name,
			email: locals.user.email,
			twoFactorEnabled: Boolean((locals.user as { twoFactorEnabled?: boolean }).twoFactorEnabled)
		},
		tenant,
		sessions
	};
};

export const actions: Actions = {
	profile: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login');
		const form = await superValidate(request, zod4(profileSchema));
		if (!form.valid) return fail(400, { form });
		await getAuth().api.updateUser({
			body: { name: form.data.name },
			headers: request.headers
		});
		return message(form, 'saved');
	}
};
