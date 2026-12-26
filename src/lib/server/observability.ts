/**
 * Observability is evlog (wide events) with the Axiom drain adapter.
 * Degraded-safe by design: with no AXIOM_API_KEY/AXIOM_DATASET it is
 * console-only structured JSON (Cloudflare Workers Logs parse it) and
 * never crashes boot; with both set, events also drain to Axiom.
 * Rules (docs/observability.md):
 * - every event: timestamp, level, event, request_id, route, duration_ms
 * - never log secrets or PII: we redact/scrub first, evlog redact:true
 *   is the second layer before console and before any drain.
 */
import { createLogger, initLogger } from 'evlog';
import { createAxiomDrain } from 'evlog/axiom';
import { getEnv } from './env';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEY =
	/(secret|token|password|passwd|authorization|cookie|api[-_]?key|session|email|phone|otp|credential|private)/i;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const LONG_TOKEN_RE = /\b[A-Za-z0-9_-]{32,}\b/g;
const PHONE_RE = /\+?\d[\d\s-]{8,}\d/g;

export function scrubText(value: string): string {
	return value
		.replace(EMAIL_RE, '[email]')
		.replace(LONG_TOKEN_RE, '[token]')
		.replace(PHONE_RE, '[phone]')
		.slice(0, 500);
}

/** Route for logs: pathname only, token-like segments collapsed. */
export function safeRoute(pathname: string): string {
	return pathname
		.split('/')
		.map((segment) =>
			segment.length >= 24 || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(segment) ? ':id' : segment
		)
		.join('/')
		.slice(0, 200);
}

function redact(value: unknown, depth = 0): unknown {
	if (depth > 3) return '[depth]';
	if (typeof value === 'string') return scrubText(value);
	if (typeof value === 'number' || typeof value === 'boolean' || value == null) return value;
	if (Array.isArray(value)) return value.slice(0, 10).map((v) => redact(v, depth + 1));
	if (value instanceof Error) return { name: value.name, message: scrubText(value.message) };
	if (typeof value === 'object') {
		const out: Record<string, unknown> = {};
		for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
			out[key] =
				key === 'request_id' && typeof v === 'string'
					? v.slice(0, 64)
					: SENSITIVE_KEY.test(key)
						? '[redacted]'
						: redact(v, depth + 1);
		}
		return out;
	}
	return typeof value === 'bigint' || typeof value === 'symbol' ? String(value) : '[value]';
}

export interface LogFields {
	request_id?: string;
	route?: string;
	method?: string;
	status?: number;
	duration_ms?: number;
	[key: string]: unknown;
}

export type ObservabilityMode = 'axiom' | 'console';

/** Pure mode resolution (testable): Axiom only with both key and dataset. */
export function resolveObservabilityMode(env: {
	AXIOM_API_KEY?: string;
	AXIOM_DATASET?: string;
}): ObservabilityMode {
	return env.AXIOM_API_KEY && env.AXIOM_DATASET ? 'axiom' : 'console';
}

let sink: ((event: Record<string, unknown>) => void) | null = null;
/** Test seam: observe emitted wide events without capturing stdout. */
export function setObservabilitySink(fn: typeof sink): void {
	sink = fn;
}

let initialized = false;
let mode: ObservabilityMode = 'console';
export function observabilityMode(): ObservabilityMode {
	ensureInitialized();
	return mode;
}

function ensureInitialized(): void {
	if (initialized) return;
	initialized = true;
	try {
		const env = getEnv();
		mode = resolveObservabilityMode(env);
		const axiomDrain =
			mode === 'axiom'
				? createAxiomDrain({
						apiKey: env.AXIOM_API_KEY as string,
						dataset: env.AXIOM_DATASET as string,
						...(env.AXIOM_ORG_ID ? { orgId: env.AXIOM_ORG_ID } : {})
					})
				: null;
		initLogger({
			pretty: false,
			redact: true,
			env: { service: 'sahlkit-web' },
			drain: (ctx) => {
				sink?.(ctx.event as Record<string, unknown>);
				return axiomDrain?.(ctx);
			}
		});
	} catch {
		// Observability must never break the app: fall back to console JSON.
		mode = 'console';
	}
}

export function logEvent(level: LogLevel, event: string, fields: LogFields = {}): void {
	ensureInitialized();
	const safe = redact(fields) as Record<string, unknown>;
	try {
		const logger = createLogger({ event, ...safe });
		logger.setLevel(level);
		logger.emit();
	} catch {
		const line = JSON.stringify({ timestamp: new Date().toISOString(), level, event, ...safe });
		if (level === 'error') console.error(line);
		else if (level === 'warn') console.warn(line);
		else console.log(line);
	}
}

/** Accept a caller request id only if it is short and boring; else mint one. */
export function resolveRequestId(incoming: string | null | undefined): string {
	if (incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming)) return incoming;
	return crypto.randomUUID();
}
