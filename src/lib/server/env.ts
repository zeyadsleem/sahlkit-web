import { z } from 'zod';

/**
 * Runtime env. Bindings arrive via `cloudflare:workers` (registered in
 * hooks.server.ts); local dev/tests read process.env. Optional integrations
 * (payments/email/AI) never crash boot — absence is a declared degraded mode.
 * Only a missing auth secret in production fails closed.
 */
export interface SahlEnv {
	DB?: D1Database;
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
	[key: string]: unknown;
}

const schema = z.object({
	BETTER_AUTH_SECRET: z.string().min(16).optional(),
	BETTER_AUTH_URL: z.string().url().optional(),
	PAYMENT_MODE: z.enum(['none', 'manual', 'mor']).default('none'),
	EMAIL_MODE: z.enum(['log', 'resend']).default('log'),
	SEED_DEMO: z.enum(['true', 'false']).default('false')
});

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
	const env = getEnv();
	const parsed = schema.parse({
		BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET,
		BETTER_AUTH_URL: env.BETTER_AUTH_URL,
		PAYMENT_MODE: env.PAYMENT_MODE || undefined,
		EMAIL_MODE: env.EMAIL_MODE || undefined,
		SEED_DEMO: env.SEED_DEMO || undefined
	});
	const isProdUrl =
		!!parsed.BETTER_AUTH_URL &&
		!parsed.BETTER_AUTH_URL.includes('localhost') &&
		!parsed.BETTER_AUTH_URL.includes('example.workers.dev');
	if (isProdUrl && !parsed.BETTER_AUTH_SECRET) {
		throw new Error('BETTER_AUTH_SECRET is required in production (fail closed)');
	}
	return { ...parsed, raw: env };
}
