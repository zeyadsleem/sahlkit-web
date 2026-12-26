import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { env as workerEnv } from 'cloudflare:workers';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { getAuth } from '#lib/server/auth.ts';
import { registerEnv, type SahlEnv } from '#lib/server/env.ts';
import { ensureReady } from '#lib/server/bootstrap.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getEnv } from '#lib/server/env.ts';
import { checkRateLimit, clientIp } from '#lib/server/services/rate-limit.ts';
import { drainOutboxImpl } from '#lib/server/services/outbox.ts';
import { logEvent, resolveRequestId, safeRoute } from '#lib/server/observability.ts';
import { CSP_ENFORCED_HEADER } from '#lib/csp.ts';

// Bindings from cloudflare:workers (adapter stubs in dev, real in workerd).
registerEnv(workerEnv as SahlEnv);

function securityHeaders(response: Response): Response {
	const headers = new Headers(response.headers);
	headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	headers.set('X-Content-Type-Options', 'nosniff');
	headers.set('X-Frame-Options', 'DENY');
	headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	// CSP: SvelteKit's csp config stamps enforced + report-only on page
	// responses (with nonce/hash sources). Non-page responses (API/auth)
	// get the enforced subset here — never overwrite Kit's headers.
	if (!headers.has('Content-Security-Policy')) {
		headers.set('Content-Security-Policy', CSP_ENFORCED_HEADER);
	}
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
}

/** Log server errors with path/status so Worker logs show the root cause. */
export const handleError: HandleServerError = ({ error, event, kind }) => {
	const status =
		kind === 'framework' || kind === 'validation'
			? error.status
			: kind === 'app'
				? (error.status ?? 500)
				: 500;
	logEvent('error', 'server.error', {
		request_id: event.locals.requestId,
		route: event.route.id ?? safeRoute(event.url.pathname),
		status,
		error: error instanceof Error ? error : String(error)
	});
	return { message: 'Internal Error' };
};

/** Paraglide resolves locale+RTL on the server; auth fails closed. */
// Outbox draining is durable via the Cron Trigger (wrangler.jsonc
// triggers.crons → scheduled handler → POST /api/internal/outbox-drain),
// so mail moves even with zero traffic. This opportunistic drain is only
// a latency backup between cron ticks; the claim/lease in the drainer
// makes concurrent drains safe — the throttle only bounds frequency.
let lastDrainAt = 0;
function maybeDrain(event: Parameters<Handle>[0]['event']) {
	if (Date.now() - lastDrainAt < 60_000) return;
	lastDrainAt = Date.now();
	const run = drainOutboxImpl(getDb(), getEnv()).catch((error) =>
		logEvent('error', 'outbox.drain_failed', { error })
	);
	const ctx = (
		event.platform as { ctx?: { waitUntil?: (p: Promise<unknown>) => void } } | undefined
	)?.ctx;
	if (ctx?.waitUntil) ctx.waitUntil(run);
}

/**
 * Durable login rate limit: atomic DB counter keyed by IP+email, checked
 * before Better Auth sees the attempt. Fail-closed on limit, fail-open
 * (logged) only if the limiter itself errors, so auth never hard-downs.
 */
async function loginRateLimit(request: Request): Promise<Response | null> {
	const path = new URL(request.url).pathname;
	if (request.method !== 'POST') return null;
	const isSignIn = path.endsWith('/api/auth/sign-in/email');
	const isSignUp = path.endsWith('/api/auth/sign-up/email');
	if (!isSignIn && !isSignUp) return null;
	try {
		let email = '';
		try {
			const body = (await request.clone().json()) as { email?: string };
			email = (body.email ?? '').toLowerCase();
		} catch {
			/* malformed body: Better Auth will reject it */
		}
		const key = isSignIn
			? `login:${clientIp(request.headers)}:${email}`
			: `signup:${clientIp(request.headers)}`;
		const result = await checkRateLimit(
			getDb(),
			key,
			isSignIn ? 15 : 20,
			isSignIn ? 15 * 60 : 60 * 60
		);
		if (!result.allowed) {
			return new Response(
				JSON.stringify({
					message: 'محاولات كتير، استنى شوية وحاول تاني / Too many attempts, try again later'
				}),
				{
					status: 429,
					headers: {
						'content-type': 'application/json',
						'retry-after': String(result.retryAfterSeconds)
					}
				}
			);
		}
	} catch (error) {
		logEvent('error', 'auth.rate_limiter_failed', { error });
	}
	return null;
}

export const handle: Handle = async ({ event, resolve }) => {
	const started = Date.now();
	event.locals.requestId = resolveRequestId(event.request.headers.get('x-request-id'));
	const response = await paraglideMiddleware(event.request, async ({ request, locale }) => {
		if (!building) await ensureReady();
		if (!building) {
			const limited = await loginRateLimit(request);
			if (limited) return securityHeaders(limited);
			maybeDrain(event);
		}
		const auth = getAuth();
		// A malformed/stale session cookie must fail closed to /login,
		// never take the page down with a 500 (seen live on /admin).
		let session = null;
		try {
			session = await auth.api.getSession({ headers: request.headers });
		} catch (error) {
			logEvent('warn', 'auth.get_session_failed', {
				request_id: event.locals.requestId,
				route: safeRoute(event.url.pathname),
				error
			});
		}
		event.locals.user = session?.user ?? null;
		event.locals.session = session?.session ?? null;
		// Better Auth's svelteKitHandler only intercepts when the request
		// origin matches BETTER_AUTH_URL — local preview (localhost) against
		// the production URL in wrangler vars would 404 every auth route.
		// Handle /api/auth/* directly; Better Auth still enforces
		// trustedOrigins/CSRF inside its handler.
		if (event.url.pathname.startsWith('/api/auth/')) {
			return securityHeaders(await auth.handler(request));
		}
		const response = await svelteKitHandler({
			auth,
			event,
			building,
			resolve: (e) =>
				resolve(e, {
					transformPageChunk: ({ html }) =>
						html
							.replace('%paraglide.lang%', locale)
							.replace('%paraglide.dir%', getTextDirection(locale))
				})
		});
		return securityHeaders(response);
	});
	const headers = new Headers(response.headers);
	if (!headers.has('x-request-id')) headers.set('x-request-id', event.locals.requestId);
	// /api/* already logs in the Hono middleware; log pages/auth here so
	// every request gets exactly one structured line.
	if (!event.url.pathname.startsWith('/api/') || event.url.pathname.startsWith('/api/auth/')) {
		logEvent(
			response.status >= 500 ? 'error' : response.status >= 400 ? 'warn' : 'info',
			'http.request',
			{
				request_id: event.locals.requestId,
				method: event.request.method,
				route: event.route.id ?? safeRoute(event.url.pathname),
				status: response.status,
				duration_ms: Date.now() - started
			}
		);
	}
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
};
