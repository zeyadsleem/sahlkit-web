/**
 * Hono app mounted in SvelteKit at /api/*. Same app lifts into a standalone
 * Worker unchanged — it depends only on the D1 binding + env.
 * request_id on every response; one structured JSON log line per request
 * (level/route/duration_ms, no secrets/PII — see ../observability.ts).
 */
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { RPCHandler } from '@orpc/server/fetch';
import { getDb, type Db } from '../db';
import type { Auth } from '../auth';
import {
	logEvent,
	observabilityMode,
	resolveRequestId,
	safeRoute,
	scrubText
} from '../observability';
import { rpcRouter } from './router';

const rpcHandler = new RPCHandler(rpcRouter);

const clientErrorBody = z.object({
	message: z.string().min(1).max(300),
	route: z.string().max(200).optional(),
	name: z.string().max(80).optional()
});

/** DB liveness with a hard budget; never leaks driver errors to callers. */
async function pingDb(db: Db): Promise<boolean> {
	try {
		await Promise.race([
			db.run(sql`select 1`),
			new Promise((_, reject) => setTimeout(() => reject(new Error('db ping timeout')), 2000))
		]);
		return true;
	} catch {
		return false;
	}
}

export function createApi(deps: { db?: Db; auth?: Auth } = {}) {
	const db = deps.db ?? getDb();
	return new Hono<{ Variables: { requestId: string } }>()
		.basePath('/api')
		.use('*', async (c, next) => {
			const requestId = resolveRequestId(c.req.header('x-request-id'));
			c.set('requestId', requestId);
			c.header('x-request-id', requestId);
			const started = Date.now();
			await next();
			const status = c.res.status;
			logEvent(status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info', 'http.request', {
				request_id: requestId,
				method: c.req.method,
				route: safeRoute(new URL(c.req.url).pathname),
				status,
				duration_ms: Date.now() - started
			});
		})
		.use('/rpc/*', async (c, next) => {
			const { matched, response } = await rpcHandler.handle(c.req.raw, {
				prefix: '/api/rpc',
				context: {
					db,
					auth: deps.auth,
					headers: c.req.raw.headers,
					requestId: c.get('requestId')
				}
			});
			if (matched) return c.newResponse(response.body, response);
			await next();
		})
		.get('/health', async (c) => {
			// Deeper than liveness, still safe: dependency states only —
			// no versions, env names, counts, or error details.
			const dbOk = await pingDb(db);
			return c.json(
				{
					ok: dbOk,
					service: 'sahlkit-api',
					time: new Date().toISOString(),
					checks: { api: 'ok', db: dbOk ? 'ok' : 'error', observability: observabilityMode() }
				},
				dbOk ? 200 : 503
			);
		})
		.post('/client-errors', zValidator('json', clientErrorBody), (c) => {
			// Optional free client-error hook (src/hooks.client.ts): log-only,
			// nothing stored, message scrubbed of email/phone/token shapes.
			const body = c.req.valid('json');
			logEvent('warn', 'client.error', {
				request_id: c.get('requestId'),
				route: safeRoute((body.route ?? '/').split('?')[0]),
				error_name: body.name ? scrubText(body.name) : 'Error',
				message: scrubText(body.message)
			});
			return c.body(null, 204);
		})
		.get('/echo', zValidator('query', z.object({ q: z.string().max(100).default('sahl') })), (c) =>
			c.json({ q: c.req.valid('query').q })
		);
}
