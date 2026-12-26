/**
 * Observability: structured JSON logs (level/request_id/route/duration_ms),
 * secret/PII redaction, deeper-but-safe health, log-only client errors.
 */
import { describe, expect, it, vi } from 'vite-plus/test';
import { createApi } from '../src/lib/server/api/app';
import { logEvent, resolveRequestId, safeRoute, scrubText } from '../src/lib/server/observability';
import { createInMemoryDb } from './helpers/in-memory-db';

describe('structured logging', () => {
	it('emits one JSON line with level/event/request_id/route/duration_ms', () => {
		const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
		logEvent('info', 'http.request', {
			request_id: 'req-12345678',
			route: '/admin',
			method: 'GET',
			status: 200,
			duration_ms: 12
		});
		const line = JSON.parse(spy.mock.calls[0][0] as string);
		expect(line).toMatchObject({
			level: 'info',
			event: 'http.request',
			request_id: 'req-12345678',
			route: '/admin',
			status: 200,
			duration_ms: 12
		});
		expect(line.ts).toBeTruthy();
		spy.mockRestore();
	});

	it('redacts sensitive keys and scrubs email/phone/token shapes', () => {
		const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		logEvent('error', 'test.redact', {
			password: 'hunter2',
			authorization: 'Bearer abc',
			message: 'user a@b.com phone +201012345678 token abcdefghijklmnopqrstuvwxyz0123456789'
		});
		const raw = spy.mock.calls[0][0] as string;
		expect(raw).not.toContain('hunter2');
		expect(raw).not.toContain('a@b.com');
		expect(raw).not.toContain('201012345678');
		expect(raw).toContain('[redacted]');
		spy.mockRestore();
		expect(scrubText('mail me at x@y.z')).toContain('[email]');
	});

	it('safeRoute collapses invite tokens; request ids are validated', () => {
		expect(safeRoute('/invite/abcdefghijklmnopqrstuvwxyz0123456789')).toBe('/invite/:id');
		expect(resolveRequestId('good-id-123')).toBe('good-id-123');
		expect(resolveRequestId('bad id with spaces and email a@b.com')).not.toContain('@');
	});
});

describe('health + client errors (real Hono app, in-memory DB)', () => {
	it('health is deeper: api + db checks, request_id header, no secrets', async () => {
		const db = await createInMemoryDb();
		const api = createApi({ db });
		const res = await api.request('/api/health');
		expect(res.status).toBe(200);
		expect(res.headers.get('x-request-id')).toBeTruthy();
		const body = await res.json();
		expect(body).toMatchObject({ ok: true, checks: { api: 'ok', db: 'ok' } });
		expect(JSON.stringify(body)).not.toMatch(/secret|token|password/i);
	});

	it('client-errors accepts a scrubbed report (204) and rejects junk (400)', async () => {
		const db = await createInMemoryDb();
		const api = createApi({ db });
		const ok = await api.request('/api/client-errors', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name: 'TypeError', message: 'boom for a@b.com', route: '/admin?x=1' })
		});
		expect(ok.status).toBe(204);
		const bad = await api.request('/api/client-errors', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ message: 'x'.repeat(301) })
		});
		expect(bad.status).toBe(400);
	});
});
