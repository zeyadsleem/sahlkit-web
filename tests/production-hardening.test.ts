/**
 * Production hardening gates (2026-12-26):
 * - auth fails closed on ENVIRONMENT=production, not on URL shape
 * - hosted payments never claim `hosted` without a checkoutUrl
 * - evlog specifier in package.json matches pnpm-lock.yaml
 * - outbox drains durably via Cron Trigger scheduled handler + guarded endpoint
 * - CSP enforced subset + strict report-only target
 * - client-errors rate limit / sampling / size bound + client budget
 * - production email sender must be a verified-domain EMAIL_FROM
 */
import { describe, expect, it, vi } from 'vite-plus/test';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateEnv, DEV_AUTH_SECRET } from '../src/lib/server/env';
import { createPaymentAdapter } from '../src/lib/server/adapters/payments';
import {
	createEmailAdapter,
	parseEmailFrom,
	resolveEmailSender
} from '../src/lib/server/adapters/email';
import { contract } from '../src/lib/shared/contract';
import {
	createApi,
	shouldSampleClientError,
	CLIENT_ERROR_RATE_LIMIT
} from '../src/lib/server/api/app';
import { CSP_ENFORCED, CSP_REPORT_ONLY, cspHeaderValue } from '../src/lib/csp';
import {
	ClientErrorBudget,
	MAX_CLIENT_ERROR_REPORTS_PER_SESSION
} from '../src/lib/client-error-report';
import { setObservabilitySink } from '../src/lib/server/observability';
import { createInMemoryDb } from './helpers/in-memory-db';
import * as schema from '../src/lib/server/db/schema';
import { patchWorkerEntry } from '../scripts/prepare-wrangler.mjs';

const STRONG_SECRET = 'test-production-secret-0123456789abcdef';

describe('auth fail-closed on ENVIRONMENT=production (not URL shape)', () => {
	it('production with no secret and no URL throws', () => {
		expect(() => validateEnv({ ENVIRONMENT: 'production' })).toThrow(/BETTER_AUTH_SECRET/);
		expect(() => validateEnv({ ENVIRONMENT: 'production' })).toThrow(/BETTER_AUTH_URL/);
	});
	it('production with localhost URL throws even with a strong secret', () => {
		expect(() =>
			validateEnv({
				ENVIRONMENT: 'production',
				BETTER_AUTH_SECRET: STRONG_SECRET,
				BETTER_AUTH_URL: 'http://localhost:5173'
			})
		).toThrow(/https|real domain/);
	});
	it('production with template placeholder URL throws', () => {
		expect(() =>
			validateEnv({
				ENVIRONMENT: 'production',
				BETTER_AUTH_SECRET: STRONG_SECRET,
				BETTER_AUTH_URL: 'https://sahlkit-web.example.workers.dev'
			})
		).toThrow(/real domain/);
	});
	it('production rejects the dev fallback secret and short secrets', () => {
		expect(() =>
			validateEnv({
				ENVIRONMENT: 'production',
				BETTER_AUTH_SECRET: DEV_AUTH_SECRET,
				BETTER_AUTH_URL: 'https://app.example.com'.replace('example.com', 'sahlkit.dev')
			})
		).toThrow(/dev-only fallback/);
		expect(() =>
			validateEnv({
				ENVIRONMENT: 'production',
				BETTER_AUTH_SECRET: 'short-but-16-chars!',
				BETTER_AUTH_URL: 'https://sahlkit.dev'
			})
		).toThrow(/at least 32/);
	});
	it('production with strong secret + real https URL passes', () => {
		const env = validateEnv({
			ENVIRONMENT: 'production',
			BETTER_AUTH_SECRET: STRONG_SECRET,
			BETTER_AUTH_URL: 'https://sahlkit.dev'
		});
		expect(env.isProduction).toBe(true);
		expect(env.ENVIRONMENT).toBe('production');
	});
	it('development/test run with zero keys; invalid ENVIRONMENT fails closed', () => {
		expect(validateEnv({}).isProduction).toBe(false);
		expect(
			validateEnv({ ENVIRONMENT: 'test', BETTER_AUTH_URL: 'http://localhost:4173' }).isProduction
		).toBe(false);
		expect(() => validateEnv({ ENVIRONMENT: 'prod' })).toThrow();
	});
	it('a production-looking URL without ENVIRONMENT is still production', () => {
		expect(() => validateEnv({ BETTER_AUTH_URL: 'https://sahlkit.dev' })).toThrow(
			/BETTER_AUTH_SECRET/
		);
	});
});

describe('hosted payments never claim hosted without checkoutUrl', () => {
	it('mor with a key but no wired driver degrades to manual_pending', async () => {
		const adapter = createPaymentAdapter({ PAYMENT_MODE: 'mor', PADDLE_API_KEY: 'pdl_test_x' });
		expect(adapter.hostedReady).toBe(false);
		const r = await adapter.checkout({ organizationId: 'org1', amountEgp: 4000 });
		expect(r.status).toBe('manual_pending');
		expect(r.checkoutUrl).toBeUndefined();
		if (r.status !== 'hosted') expect(r.degradedReason).toBe('hosted_driver_not_wired');
		expect(r.instructions).toContain(r.reference);
	});
	it('mor without a key degrades with its own reason; manual/none unchanged', async () => {
		const mor = await createPaymentAdapter({ PAYMENT_MODE: 'mor' }).checkout({
			organizationId: 'o',
			amountEgp: 10
		});
		expect(mor.status).toBe('manual_pending');
		if (mor.status !== 'hosted') expect(mor.degradedReason).toBe('hosted_provider_key_missing');
		expect(
			(
				await createPaymentAdapter({ PAYMENT_MODE: 'manual' }).checkout({
					organizationId: 'o',
					amountEgp: 10
				})
			).status
		).toBe('manual_pending');
		expect(
			(await createPaymentAdapter({}).checkout({ organizationId: 'o', amountEgp: 10 })).status
		).toBe('disabled');
	});
	it('contract output schema rejects hosted without checkoutUrl', () => {
		const output = contract.billing.checkout['~orpc'].outputSchema!;
		expect(output.safeParse({ mode: 'mor', status: 'hosted', reference: 'SAHL-X' }).success).toBe(
			false
		);
		expect(
			output.safeParse({
				mode: 'mor',
				status: 'hosted',
				reference: 'SAHL-X',
				checkoutUrl: 'https://checkout.example.com/session'
			}).success
		).toBe(true);
		expect(
			output.safeParse({
				mode: 'mor',
				status: 'manual_pending',
				reference: 'SAHL-X',
				instructions: 'pay manually',
				degradedReason: 'hosted_driver_not_wired'
			}).success
		).toBe(true);
	});
});

describe('evlog package.json ↔ pnpm-lock.yaml compatibility', () => {
	it('specifier in package.json equals the lockfile importer specifier', () => {
		const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
		const lock = readFileSync(new URL('../pnpm-lock.yaml', import.meta.url), 'utf8');
		const importer = lock.split('\npackages:')[0];
		const match = importer.match(/^\s+evlog:\n\s+specifier: (.+)$/m);
		expect(match?.[1].trim()).toBe(pkg.dependencies.evlog);
		// Resolved version in the lock satisfies the ^ range.
		const resolved = lock.match(/^\s+evlog@(\d+\.\d+\.\d+):/m);
		expect(resolved).toBeTruthy();
		const [major] = resolved![1].split('.').map(Number);
		expect(major).toBe(Number(pkg.dependencies.evlog.replace(/^\^/, '').split('.')[0]));
	});
});

describe('outbox durable drain via cron scheduled handler', () => {
	it('patchWorkerEntry adds scheduled that calls the guarded endpoint with the secret', async () => {
		const source = `export default {\n\tasync fetch(req, env) {\n\t\tglobalThis.__sahlkit_cron_seen = { url: req.url, cron: req.headers.get('x-sahlkit-cron') };\n\t\treturn new Response('{}');\n\t}\n};\n`;
		const patched = patchWorkerEntry(source);
		expect(patched).toContain('async scheduled');
		expect(patchWorkerEntry(patched)).toBe(patched); // idempotent
		const dir = mkdtempSync(join(tmpdir(), 'sahlkit-cron-'));
		const file = join(dir, 'worker.mjs');
		writeFileSync(file, patched);
		const worker = (await import(pathToFileURL(file).href)).default;
		await worker.scheduled({}, { BETTER_AUTH_SECRET: STRONG_SECRET }, {});
		const seen = (globalThis as Record<string, unknown>).__sahlkit_cron_seen as {
			url: string;
			cron: string;
		};
		expect(seen.url).toBe('https://sahlkit.internal/api/internal/outbox-drain');
		expect(seen.cron).toBe(STRONG_SECRET);
	});
	it('patchWorkerEntry fails loudly when the adapter entry shape changes', () => {
		expect(() => patchWorkerEntry('export const handler = {};')).toThrow(/scheduled/);
	});
	it('wrangler.jsonc declares the cron trigger and production environment', () => {
		const wrangler = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
		expect(wrangler).toContain('"crons": ["*/5 * * * *"]');
		expect(wrangler).toContain('"ENVIRONMENT": "production"');
	});
	it('endpoint fails closed without secret, rejects wrong secret, drains with the right one', async () => {
		const db = await createInMemoryDb();
		await db.insert(schema.outbox).values({
			id: 'outbox-cron-1',
			organizationId: 'org1',
			type: 'email.notification',
			payloadJson: JSON.stringify({ to: 'a@test.dev', subject: 'hi', body: 'hello' }),
			status: 'pending',
			attempts: 0,
			createdAt: new Date()
		});
		const noSecret = createApi({ db, env: { EMAIL_MODE: 'log' } });
		expect((await noSecret.request('/api/internal/outbox-drain', { method: 'POST' })).status).toBe(
			503
		);

		const api = createApi({ db, env: { EMAIL_MODE: 'log', BETTER_AUTH_SECRET: STRONG_SECRET } });
		const wrong = await api.request('/api/internal/outbox-drain', {
			method: 'POST',
			headers: { 'x-sahlkit-cron': 'wrong-secret-value-0123456789' }
		});
		expect(wrong.status).toBe(401);
		const ok = await api.request('/api/internal/outbox-drain', {
			method: 'POST',
			headers: { 'x-sahlkit-cron': STRONG_SECRET }
		});
		expect(ok.status).toBe(200);
		const body = (await ok.json()) as { claimed: number; skippedLog: number };
		expect(body.claimed).toBe(1);
		expect(body.skippedLog).toBe(1); // log mode: skipped honestly, never "sent"
		const rows = await db.select().from(schema.outbox);
		expect(rows[0].status).toBe('skipped');
	});
});

describe('CSP enforced gradually', () => {
	it('enforced subset has no unsafe-inline and locks object/base/frame/form', () => {
		const header = cspHeaderValue(CSP_ENFORCED);
		expect(header).toContain("object-src 'none'");
		expect(header).toContain("base-uri 'self'");
		expect(header).toContain("frame-ancestors 'none'");
		expect(header).toContain("form-action 'self'");
		expect(header).not.toContain('unsafe-inline');
		expect(header).not.toContain('unsafe-eval');
	});
	it('report-only target is the strict policy without unsafe-inline scripts', () => {
		// SvelteKit 500s every page if report-only lacks a report destination.
		expect(CSP_REPORT_ONLY['report-uri']).toEqual(['/api/csp-reports']);
		expect(CSP_REPORT_ONLY['default-src']).toEqual(['self']);
		expect(CSP_REPORT_ONLY['script-src']).toEqual(['self']);
		expect(CSP_REPORT_ONLY['style-src']).toEqual(['self']);
		// Inline style attributes are permanent; style elements are not.
		expect(CSP_REPORT_ONLY['style-src-attr']).toEqual(['unsafe-inline']);
	});
});

describe('csp violation reports endpoint', () => {
	it('accepts a browser report (204, logged scrubbed) and drops junk silently', async () => {
		const db = await createInMemoryDb();
		const api = createApi({ db, env: {} });
		const events: Array<Record<string, unknown>> = [];
		setObservabilitySink((e) => events.push(e));
		const ok = await api.request('/api/csp-reports', {
			method: 'POST',
			headers: { 'content-type': 'application/csp-report', 'cf-connecting-ip': '203.0.113.20' },
			body: JSON.stringify({
				'csp-report': {
					'document-uri': 'https://sahlkit.dev/admin?token=secret',
					'violated-directive': 'script-src',
					'blocked-uri': 'inline'
				}
			})
		});
		const junk = await api.request('/api/csp-reports', {
			method: 'POST',
			headers: { 'content-type': 'application/csp-report', 'cf-connecting-ip': '203.0.113.21' },
			body: 'not json'
		});
		setObservabilitySink(null);
		expect(ok.status).toBe(204);
		expect(junk.status).toBe(204);
		const violation = events.find((e) => e.event === 'csp.violation');
		expect(violation).toMatchObject({
			route: '/admin',
			directive: 'script-src',
			blocked: 'inline'
		});
		expect(JSON.stringify(events)).not.toContain('token=secret');
	});
});

describe('client-errors rate limit, sampling, size, client budget', () => {
	it('sampling is deterministic and honors 0/1 bounds', () => {
		expect(shouldSampleClientError(1, 'anything')).toBe(true);
		expect(shouldSampleClientError(0, 'anything')).toBe(false);
		expect(shouldSampleClientError(0.5, 'TypeError\n/admin\nboom')).toBe(
			shouldSampleClientError(0.5, 'TypeError\n/admin\nboom')
		);
	});
	it('client budget caps per session and dedupes repeats', () => {
		const budget = new ClientErrorBudget();
		const report = { name: 'TypeError', message: 'boom', route: '/admin' };
		expect(budget.allow(report)).toBe(true);
		expect(budget.allow(report)).toBe(false);
		for (let i = 0; i < MAX_CLIENT_ERROR_REPORTS_PER_SESSION + 3; i++) {
			budget.allow({ name: 'Error', message: `e${i}`, route: '/' });
		}
		expect(budget.sent).toBe(MAX_CLIENT_ERROR_REPORTS_PER_SESSION);
	});
	it('server rate-limits per IP (429), rejects oversized (413), samples out at rate 0', async () => {
		const db = await createInMemoryDb();
		const api = createApi({ db, env: {} });
		const post = (ip: string, body: unknown, headers: Record<string, string> = {}) =>
			api.request('/api/client-errors', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip, ...headers },
				body: JSON.stringify(body)
			});
		let lastStatus = 0;
		for (let i = 0; i < CLIENT_ERROR_RATE_LIMIT + 1; i++) {
			lastStatus = (await post('203.0.113.7', { message: `boom ${i}`, route: '/' })).status;
		}
		expect(lastStatus).toBe(429);
		// A different IP is unaffected.
		expect((await post('203.0.113.8', { message: 'boom', route: '/' })).status).toBe(204);
		// Oversized declared body is rejected before parsing.
		const big = await post('203.0.113.9', { message: 'x' }, { 'content-length': '99999' });
		expect(big.status).toBe(413);
		// Sample rate 0: accepted (204) but nothing is logged.
		const events: Array<Record<string, unknown>> = [];
		setObservabilitySink((e) => events.push(e));
		const sampled = createApi({ db, env: { CLIENT_ERROR_SAMPLE_RATE: '0' } });
		const res = await sampled.request('/api/client-errors', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.10' },
			body: JSON.stringify({ message: 'sampled out', route: '/' })
		});
		setObservabilitySink(null);
		expect(res.status).toBe(204);
		expect(events.filter((e) => e.event === 'client.error')).toEqual([]);
	});
});

describe('production email sender', () => {
	it('parseEmailFrom accepts Name <addr> and bare addresses only', () => {
		expect(parseEmailFrom('SahlKit <no-reply@sahlkit.dev>')?.domain).toBe('sahlkit.dev');
		expect(parseEmailFrom('no-reply@sahlkit.dev')?.address).toBe('no-reply@sahlkit.dev');
		expect(parseEmailFrom('not-an-email')).toBeNull();
	});
	it('production without EMAIL_FROM or with resend.dev sender degrades, never sends', async () => {
		expect(resolveEmailSender({ ENVIRONMENT: 'production' }).ok).toBe(false);
		expect(
			resolveEmailSender({
				ENVIRONMENT: 'production',
				EMAIL_FROM: 'SahlKit <onboarding@resend.dev>'
			}).ok
		).toBe(false);
		expect(
			resolveEmailSender({
				ENVIRONMENT: 'production',
				EMAIL_FROM: 'SahlKit <no-reply@sahlkit.dev>'
			})
		).toEqual({ ok: true, from: 'SahlKit <no-reply@sahlkit.dev>' });
		// Dev keeps the zero-key shared sender.
		expect(resolveEmailSender({}).ok).toBe(true);

		const fetchSpy = vi.fn();
		vi.stubGlobal('fetch', fetchSpy);
		const adapter = createEmailAdapter({
			ENVIRONMENT: 'production',
			EMAIL_MODE: 'resend',
			RESEND_API_KEY: 're_test_x'
		});
		const result = await adapter.send({ to: 'a@test.dev', subject: 'hi', html: '<p>hi</p>' });
		vi.unstubAllGlobals();
		expect(result.delivered).toBe(false);
		expect(result.driver).toBe('log');
		expect(result.reason).toContain('EMAIL_FROM');
		expect(fetchSpy).not.toHaveBeenCalled();
	});
	it('production with verified sender sends through Resend with that from', async () => {
		const fetchSpy = vi.fn(
			async (_url: string, _init?: RequestInit) => new Response('{}', { status: 200 })
		);
		vi.stubGlobal('fetch', fetchSpy);
		const adapter = createEmailAdapter({
			ENVIRONMENT: 'production',
			EMAIL_MODE: 'resend',
			RESEND_API_KEY: 're_test_x',
			EMAIL_FROM: 'SahlKit <no-reply@sahlkit.dev>'
		});
		const result = await adapter.send({ to: 'a@test.dev', subject: 'hi', html: '<p>hi</p>' });
		vi.unstubAllGlobals();
		expect(result).toEqual({ driver: 'resend', delivered: true, reason: undefined });
		const body = JSON.parse(fetchSpy.mock.calls[0]![1]!.body as string);
		expect(body.from).toBe('SahlKit <no-reply@sahlkit.dev>');
	});
});
