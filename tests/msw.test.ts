/**
 * MSW at the network boundary: the real typed oRPC client and real fetch
 * run unmodified; only HTTP is mocked. onUnhandledRequest: 'error' makes
 * any request without a handler fail loudly instead of hitting the network.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vite-plus/test';
import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import type { ContractRouterClient } from '@orpc/contract';
import type { Contract } from '../src/lib/shared/contract';
import { server } from './mocks/server';
import { itemsErrorHandler } from './mocks/handlers';

let rpc: ContractRouterClient<Contract>;

beforeAll(() => {
	server.listen({ onUnhandledRequest: 'error' });
	// Create the client AFTER MSW patches fetch, or RPCLink captures the
	// original fetch and requests escape to the real network (hang).
	rpc = createORPCClient(new RPCLink({ url: 'http://sahlkit.test/api/rpc' }));
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('MSW network-boundary mocks', { timeout: 20_000 }, () => {
	it('happy path: typed client reads health and items over mocked HTTP', async () => {
		await expect(rpc.health()).resolves.toMatchObject({ ok: true, service: 'sahlkit-api' });
		const { items } = await rpc.items.list();
		expect(items).toHaveLength(2);
		expect(items[0]).toMatchObject({ title: 'حجز قاعة الاجتماعات', status: 'active' });
	});

	it('happy path: plain fetch sees the deeper health payload', async () => {
		const res = await fetch('http://sahlkit.test/api/health');
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ ok: true, checks: { api: 'ok', db: 'ok' } });
	});

	it('per-test override: items endpoint 500s, then resetHandlers restores happy', async () => {
		server.use(itemsErrorHandler);
		await expect(rpc.items.list()).rejects.toThrow();
		server.resetHandlers();
		await expect(rpc.items.list()).resolves.toMatchObject({
			items: [{ id: 'item-1' }, { id: 'item-2' }]
		});
	});

	it('unhandled requests error instead of reaching the network', async () => {
		await expect(fetch('http://sahlkit.test/api/not-mocked')).rejects.toThrow();
	});
});
