/**
 * Hono app mounted in SvelteKit at /api/*. Same app lifts into a standalone
 * Worker unchanged — it depends only on the D1 binding + env.
 * request_id on every response; one structured JSON log line per request
 * (level/route/duration_ms, no secrets/PII — see ../observability.ts).
 */
import { Hono, type Context, type Next } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { RPCHandler } from '@orpc/server/fetch';
import { getDb, type Db } from '../db';
import type { Auth } from '../auth';
import { getEnv, type SahlEnv } from '../env';
import {
	logEvent,
	observabilityMode,
	resolveRequestId,
	safeRoute,
	scrubText
} from '../observability';
import { checkRateLimit, clientIp } from '../services/rate-limit';
import { drainOutboxImpl } from '../services/outbox';
import { rpcRouter } from './router';

const rpcHandler = new RPCHandler(rpcRouter);

const clientErrorBody = z.object({
	message: z.string().min(1).max(300),
	route: z.string().max(200).optional(),
	name: z.string().max(80).optional()
});

/** Client-error abuse bounds: body size, per-IP rate, optional sampling. */
export const CLIENT_ERROR_MAX_BODY_BYTES = 2048;
export const CLIENT_ERROR_RATE_LIMIT = 20;
export const CLIENT_ERROR_RATE_WINDOW_SECONDS = 60;

/**
 * Deterministic sampling: the same error (name+route+message) is always
 * kept or always dropped at a given rate, so a sampled-out bug does not
 * flicker and counts stay interpretable. Rate 1 (default) keeps all.
 */
export function shouldSampleClientError(rate: number, key: string): boolean {
	if (rate >= 1) return true;
	if (rate <= 0) return false;
	let hash = 0x811c9dc5;
	for (let i = 0; i < key.length; i++) {
		hash ^= key.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return (hash >>> 0) / 0x100000000 < rate;
}

/** Constant-time-ish secret compare via digests (lengths never leak). */
async function secretMatches(provided: string | undefined, expected: string): Promise<boolean> {
	if (!provided) return false;
	const enc = new TextEncoder();
	const [a, b] = await Promise.all([
		crypto.subtle.digest('SHA-256', enc.encode(provided)),
		crypto.subtle.digest('SHA-256', enc.encode(expected))
	]);
	const va = new Uint8Array(a);
	const vb = new Uint8Array(b);
	let diff = 0;
	for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
	return diff === 0;
}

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

export function createApi(deps: { db?: Db; auth?: Auth; env?: SahlEnv } = {}) {
	const db = deps.db ?? getDb();
	const env = () => deps.env ?? getEnv();
	/**
	 * Abuse bounds for public log-only endpoints (client-errors, csp-reports):
	 * reject oversized bodies before parsing, bound per-IP rate with the
	 * atomic DB limiter. A limiter failure fails open (logged):
	 * observability must not break pages, and a dead DB is already a
	 * bigger incident than log spam.
	 */
	const boundedLogEndpoint = (keyPrefix: string) => async (c: Context, next: Next) => {
		const length = Number(c.req.header('content-length') ?? 0);
		if (length > CLIENT_ERROR_MAX_BODY_BYTES) {
			return c.json({ error: 'payload_too_large' }, 413);
		}
		try {
			const result = await checkRateLimit(
				db,
				`${keyPrefix}:${clientIp(c.req.raw.headers)}`,
				CLIENT_ERROR_RATE_LIMIT,
				CLIENT_ERROR_RATE_WINDOW_SECONDS
			);
			if (!result.allowed) {
				c.header('retry-after', String(result.retryAfterSeconds));
				return c.json({ error: 'rate_limited' }, 429);
			}
		} catch (error) {
			logEvent('warn', `${keyPrefix}.rate_limiter_failed`, { error });
		}
		await next();
	};
	return new Hono<{ Variables: { requestId: string } }>()
		.basePath('/api')
		.onError((err, c) => {
			// Infra failures (DB/driver) never leak: log with requestId,
			// answer generic. Domain errors are mapped in the oRPC router.
			const requestId = c.get('requestId') ?? resolveRequestId(c.req.header('x-request-id'));
			logEvent('error', 'http.internal_error', {
				request_id: requestId,
				route: safeRoute(new URL(c.req.url).pathname),
				error: err
			});
			c.header('x-request-id', requestId);
			return c.json({ error: 'internal_error' }, 500);
		})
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
		.post(
			'/client-errors',
			boundedLogEndpoint('client-errors'),
			zValidator('json', clientErrorBody),
			(c) => {
				// Optional free client-error hook (src/hooks.client.ts): log-only,
				// nothing stored, message scrubbed of email/phone/token shapes.
				const body = c.req.valid('json');
				const route = safeRoute((body.route ?? '/').split('?')[0]);
				const name = body.name ? scrubText(body.name) : 'Error';
				const message = scrubText(body.message);
				// Resilient parse: observability tuning never 500s a report.
				const parsedRate = Number(env().CLIENT_ERROR_SAMPLE_RATE);
				const rate = Number.isFinite(parsedRate) ? Math.min(1, Math.max(0, parsedRate)) : 1;
				if (shouldSampleClientError(rate, `${name}\n${route}\n${message}`)) {
					logEvent('warn', 'client.error', {
						request_id: c.get('requestId'),
						route,
						error_name: name,
						message
					});
				}
				return c.body(null, 204);
			}
		)
		.post('/csp-reports', boundedLogEndpoint('csp-reports'), async (c) => {
			// CSP report-only violations (src/lib/csp.ts phase 2): log-only,
			// bounded like client-errors, fields scrubbed, nothing stored.
			// Promotion of a directive to enforced requires zero of these
			// in production logs across a full release (docs/security.md).
			try {
				const text = (await c.req.text()).slice(0, CLIENT_ERROR_MAX_BODY_BYTES);
				const report =
					(JSON.parse(text) as Record<string, Record<string, unknown>>)['csp-report'] ?? {};
				const str = (v: unknown) => (typeof v === 'string' ? scrubText(v) : '');
				let route = '/';
				try {
					route = safeRoute(new URL((report['document-uri'] as string) ?? '').pathname);
				} catch {
					/* keep '/' */
				}
				logEvent('warn', 'csp.violation', {
					request_id: c.get('requestId'),
					route,
					directive: str(report['violated-directive'] ?? report['effective-directive']),
					blocked: str(report['blocked-uri']).slice(0, 200)
				});
			} catch {
				/* malformed report: drop silently, never 500 a browser report */
			}
			return c.body(null, 204);
		})
		.post('/internal/outbox-drain', async (c) => {
			// Durable outbox draining: the Cron Trigger's scheduled handler
			// (scripts/prepare-wrangler.mjs) calls this every 5 minutes, so
			// mail moves with zero user traffic and zero extra keys — the
			// shared secret is BETTER_AUTH_SECRET, already required in
			// production. Fail closed: no secret configured, no drain.
			const secret = env().BETTER_AUTH_SECRET;
			if (!secret) return c.json({ error: 'cron_secret_not_configured' }, 503);
			if (!(await secretMatches(c.req.header('x-sahlkit-cron'), secret))) {
				return c.json({ error: 'unauthorized' }, 401);
			}
			const limit = await checkRateLimit(db, 'cron:outbox-drain', 12, 60);
			if (!limit.allowed) {
				c.header('retry-after', String(limit.retryAfterSeconds));
				return c.json({ error: 'rate_limited' }, 429);
			}
			const result = await drainOutboxImpl(db, env(), undefined, 50);
			logEvent('info', 'outbox.cron_drain', { request_id: c.get('requestId'), ...result });
			return c.json(result);
		})
		.get('/echo', zValidator('query', z.object({ q: z.string().max(100).default('sahl') })), (c) =>
			c.json({ q: c.req.valid('query').q })
		);
}
