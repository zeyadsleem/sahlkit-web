/**
 * Guest booking API for /book/[slug]: POST creates a real server booking
 * (atomic provider-slot claim + idempotency key), GET lists taken slots.
 * Errors are explicit: 404 unknown slug, 409 slot taken, 422 invalid,
 * 429 rate-limited — the client must never fake success on failure.
 */
import { json, type RequestHandler } from '@sveltejs/kit';
import { Effect, Exit, Cause } from 'effect';
import { z } from 'zod';
import { getDb } from '#lib/server/db/index.ts';
import { createPublicBooking, listTakenSlots } from '#lib/server/services/public-booking.ts';
import { checkRateLimit, clientIp } from '#lib/server/services/rate-limit.ts';
import { ServiceError } from '#lib/domain/errors.ts';

const bodySchema = z.object({
	slug: z.string().min(1).max(80),
	serviceId: z.string().min(1).max(40),
	providerId: z.string().min(1).max(40),
	date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
	time: z.string().regex(/^\d{2}:\d{2}$/),
	customerName: z.string().min(2).max(80),
	phone: z.string().min(7).max(20),
	idempotencyKey: z.string().min(8).max(80)
});

function fail(err: unknown): Response {
	if (err instanceof ServiceError) {
		const status =
			err.code === 'not_found'
				? 404
				: err.code === 'conflict'
					? 409
					: err.code === 'invalid'
						? 422
						: 500;
		return json({ ok: false, code: err.code, message: err.message }, { status });
	}
	return json({ ok: false, code: 'internal', message: 'booking failed' }, { status: 500 });
}

export const POST: RequestHandler = async ({ request }) => {
	const parsed = bodySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success)
		return json({ ok: false, code: 'invalid', message: 'invalid booking data' }, { status: 422 });
	const db = getDb();
	const limited = await checkRateLimit(db, `public-book:${clientIp(request.headers)}`, 20, 3600);
	if (!limited.allowed)
		return json(
			{ ok: false, code: 'rate_limited', message: 'too many attempts' },
			{ status: 429, headers: { 'retry-after': String(limited.retryAfterSeconds) } }
		);
	const exit = await Effect.runPromiseExit(createPublicBooking(db, parsed.data));
	if (Exit.isFailure(exit)) return fail(Cause.squash(exit.cause));
	return json({ ok: true, booking: exit.value }, { status: exit.value.replayed ? 200 : 201 });
};

export const GET: RequestHandler = async ({ url }) => {
	const slug = url.searchParams.get('slug') ?? '';
	const providerId = url.searchParams.get('providerId') ?? '';
	const date = url.searchParams.get('date') ?? '';
	if (!slug || !providerId || !/^\d{4}-\d{2}-\d{2}$/.test(date))
		return json({ ok: false, code: 'invalid' }, { status: 422 });
	const exit = await Effect.runPromiseExit(listTakenSlots(getDb(), { slug, providerId, date }));
	if (Exit.isFailure(exit)) return fail(Cause.squash(exit.cause));
	return json({ ok: true, taken: exit.value });
};
