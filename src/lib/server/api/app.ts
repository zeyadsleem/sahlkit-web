/**
 * Hono app mounted in SvelteKit at /api/*. Same app lifts into a standalone
 * Worker unchanged — it depends only on the D1 binding + env.
 * request_id on every response; structured log line per request (no secrets).
 */
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { RPCHandler } from '@orpc/server/fetch';
import { getDb, type Db } from '../db';
import type { Auth } from '../auth';
import { rpcRouter } from './router';

const rpcHandler = new RPCHandler(rpcRouter);

export function createApi(deps: { db?: Db; auth?: Auth } = {}) {
	const db = deps.db ?? getDb();
	return new Hono()
		.basePath('/api')
		.use('*', async (c, next) => {
			const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
			c.header('x-request-id', requestId);
			const started = Date.now();
			await next();
			console.log(
				JSON.stringify({
					request_id: requestId,
					method: c.req.method,
					path: new URL(c.req.url).pathname,
					status: c.res.status,
					ms: Date.now() - started
				})
			);
		})
		.use('/rpc/*', async (c, next) => {
			const { matched, response } = await rpcHandler.handle(c.req.raw, {
				prefix: '/api/rpc',
				context: {
					db,
					auth: deps.auth,
					headers: c.req.raw.headers,
					requestId: c.req.header('x-request-id') ?? ''
				}
			});
			if (matched) return c.newResponse(response.body, response);
			await next();
		})
		.get('/health', (c) =>
			c.json({ ok: true, service: 'sahlkit-api', time: new Date().toISOString() })
		)
		.get('/echo', zValidator('query', z.object({ q: z.string().max(100).default('sahl') })), (c) =>
			c.json({ q: c.req.valid('query').q })
		);
}
