import { z } from 'zod';

/**
 * Runtime env. Bindings arrive via `cloudflare:workers` (registered in
 * hooks.server.ts); local dev/tests read process.env. Optional integrations
 * (payments/email/AI) never crash boot — absence is a declared degraded mode.
 *
 * Auth fails closed on ENVIRONMENT, not on the URL shape: with
 * ENVIRONMENT=production a strong BETTER_AUTH_SECRET and a real https
 * BETTER_AUTH_URL are mandatory even if the URL is missing, localhost, or
 * the template placeholder. A production-looking URL without an explicit
 * ENVIRONMENT is also treated as production (defense in depth for deploys
 * that predate the variable), never the other way around.
 */
export interface SahlEnv {
	DB?: D1Database;
	ENVIRONMENT?: string;
	BETTER_AUTH_SECRET?: string;
	BETTER_AUTH_URL?: string;
	DATABASE_URL?: string;
	SEED_DEMO?: string;
	PAYMENT_MODE?: string;
	PADDLE_API_KEY?: string;
	EMAIL_MODE?: string;
	RESEND_API_KEY?: string;
	EMAIL_FROM?: string;
	AXIOM_API_KEY?: string;
	AXIOM_DATASET?: string;
	AXIOM_ORG_ID?: string;
	CLIENT_ERROR_SAMPLE_RATE?: string;
	[key: string]: unknown;
}

export type Environment = 'development' | 'test' | 'production';

/** The dev-only fallback in auth.ts; never acceptable in production. */
export const DEV_AUTH_SECRET = 'sahlkit-dev-only-secret-change-me-0123456789';
export const MIN_PRODUCTION_SECRET_LENGTH = 32;

const schema = z.object({
	ENVIRONMENT: z.enum(['development', 'test', 'production']).optional(),
	BETTER_AUTH_SECRET: z.string().min(16).optional(),
	BETTER_AUTH_URL: z.string().url().optional(),
	PAYMENT_MODE: z.enum(['none', 'manual', 'mor']).default('none'),
	EMAIL_MODE: z.enum(['log', 'resend']).default('log'),
	SEED_DEMO: z.enum(['true', 'false']).default('false'),
	// Observability tuning must never crash boot: an invalid rate means 1.
	CLIENT_ERROR_SAMPLE_RATE: z.coerce.number().min(0).max(1).catch(1).default(1)
});

function isPlaceholderOrLocalHost(hostname: string): boolean {
	return (
		hostname === 'localhost' ||
		hostname === '127.0.0.1' ||
		hostname === '::1' ||
		hostname.endsWith('.local') ||
		hostname.includes('example.') ||
		hostname.startsWith('example.') ||
		hostname.endsWith('.example') ||
		hostname.endsWith('.invalid')
	);
}

/** True when the URL alone already proves this is not a local dev run. */
export function looksLikeProductionUrl(url: string | undefined): boolean {
	if (!url) return false;
	try {
		const parsed = new URL(url);
		return parsed.protocol === 'https:' && !isPlaceholderOrLocalHost(parsed.hostname);
	} catch {
		return false;
	}
}

/**
 * Pure validation (testable without process.env). Throws with the missing
 * variable named — never with a secret value — when production auth is
 * not fully configured.
 */
export function validateEnv(env: SahlEnv) {
	const parsed = schema.parse({
		ENVIRONMENT: env.ENVIRONMENT || undefined,
		BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET || undefined,
		BETTER_AUTH_URL: env.BETTER_AUTH_URL || undefined,
		PAYMENT_MODE: env.PAYMENT_MODE || undefined,
		EMAIL_MODE: env.EMAIL_MODE || undefined,
		SEED_DEMO: env.SEED_DEMO || undefined,
		CLIENT_ERROR_SAMPLE_RATE: env.CLIENT_ERROR_SAMPLE_RATE || undefined
	});
	const isProduction =
		parsed.ENVIRONMENT === 'production' || looksLikeProductionUrl(parsed.BETTER_AUTH_URL);
	const ENVIRONMENT: Environment =
		parsed.ENVIRONMENT ?? (isProduction ? 'production' : 'development');

	if (isProduction) {
		const problems: string[] = [];
		if (!parsed.BETTER_AUTH_SECRET) {
			problems.push('BETTER_AUTH_SECRET is required in production');
		} else if (parsed.BETTER_AUTH_SECRET === DEV_AUTH_SECRET) {
			problems.push('BETTER_AUTH_SECRET must not be the dev-only fallback in production');
		} else if (parsed.BETTER_AUTH_SECRET.length < MIN_PRODUCTION_SECRET_LENGTH) {
			problems.push(
				`BETTER_AUTH_SECRET must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production`
			);
		}
		if (!parsed.BETTER_AUTH_URL) {
			problems.push('BETTER_AUTH_URL is required in production');
		} else {
			const url = new URL(parsed.BETTER_AUTH_URL);
			if (url.protocol !== 'https:') {
				problems.push('BETTER_AUTH_URL must use https in production');
			} else if (isPlaceholderOrLocalHost(url.hostname)) {
				problems.push(
					'BETTER_AUTH_URL must be your real domain in production (not localhost or the template placeholder)'
				);
			}
		}
		if (problems.length) {
			throw new Error(`Invalid production environment (fail closed): ${problems.join('; ')}`);
		}
	}
	return { ...parsed, ENVIRONMENT, isProduction, raw: env };
}

const globalRef = globalThis as typeof globalThis & { __sahl_env?: SahlEnv };
export function registerEnv(env: SahlEnv | undefined | null) {
	if (env && Object.keys(env).length) globalRef.__sahl_env = env;
}
export function getEnv(): SahlEnv {
	const fromProcess: SahlEnv =
		typeof process !== 'undefined' && process.env ? (process.env as SahlEnv) : {};
	const merged: SahlEnv = { ...fromProcess };
	for (const [k, v] of Object.entries(globalRef.__sahl_env ?? {})) {
		if (v !== undefined && v !== '') merged[k] = v;
	}
	return merged;
}
export function parsedEnv() {
	return validateEnv(getEnv());
}
