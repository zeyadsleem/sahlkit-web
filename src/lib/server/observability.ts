/**
 * Free observability: one structured JSON line per event on stdout/stderr.
 * Cloudflare Workers Logs (and any log drain) parse JSON natively — no paid
 * service, no SDK, no keys. Rules (docs/observability.md):
 * - every line: ts, level, event, request_id (when known), route, duration_ms
 * - never log secrets or PII: sensitive keys are redacted by name, and
 *   email/phone/token-shaped values are scrubbed from free text.
 */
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

export function logEvent(level: LogLevel, event: string, fields: LogFields = {}): void {
	const line = JSON.stringify({
		ts: new Date().toISOString(),
		level,
		event,
		...(redact(fields) as Record<string, unknown>)
	});
	if (level === 'error') console.error(line);
	else if (level === 'warn') console.warn(line);
	else console.log(line);
}

/** Accept a caller request id only if it is short and boring; else mint one. */
export function resolveRequestId(incoming: string | null | undefined): string {
	if (incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming)) return incoming;
	return crypto.randomUUID();
}
