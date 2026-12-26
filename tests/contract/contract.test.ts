/**
 * Contract tests: src/lib/shared/contract.ts is the single source of truth.
 * Every procedure must carry an output schema, an input schema (or be an
 * explicitly listed no-input procedure), never accept a tenant id from the
 * client, and the server router + typed client must match it exactly —
 * same paths, same schema objects, same wire shape.
 */
import { describe, expect, it } from 'vite-plus/test';
import { readFileSync } from 'node:fs';
import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import type { ContractRouterClient } from '@orpc/contract';
import { contract, type Contract } from '../../src/lib/shared/contract';
import { rpcRouter } from '../../src/lib/server/api/router';

type Leaf = { path: string; meta: Record<string, any> };

function leaves(node: any, prefix = ''): Leaf[] {
	if (node && typeof node === 'object' && '~orpc' in node) {
		return [{ path: prefix, meta: node['~orpc'] }];
	}
	return Object.entries(node ?? {}).flatMap(([key, value]) =>
		leaves(value, prefix ? `${prefix}.${key}` : key)
	);
}

const contractLeaves = leaves(contract);
const routerLeaves = leaves(rpcRouter);
const byPath = (list: Leaf[]) => new Map(list.map((l) => [l.path, l]));

/** Procedures that deliberately take no input. Adding one here is a decision. */
const NO_INPUT = new Set([
	'health',
	'me',
	'items.list',
	'members.invitations',
	'members.list',
	'notifications.list',
	'notifications.markAllRead',
	'notifications.preferences',
	'admin.overview',
	'admin.exportItems',
	'admin.drainOutbox',
	'examples.store.seedDemo',
	'examples.store.orders',
	'manualPayments.list',
	'billing.status'
]);

function isStandardSchema(schema: any): boolean {
	return !!schema && typeof schema['~standard']?.validate === 'function';
}

/** Collect object-shape keys anywhere inside a Zod schema (bounded walk). */
function shapeKeys(schema: any, seen = new Set<any>(), depth = 0): string[] {
	if (!schema || typeof schema !== 'object' || seen.has(schema) || depth > 8) return [];
	seen.add(schema);
	const def = schema.def ?? schema._zod?.def ?? {};
	const keys: string[] = [];
	if (def.shape && typeof def.shape === 'object') keys.push(...Object.keys(def.shape));
	for (const value of Object.values(def)) {
		if (Array.isArray(value)) for (const v of value) keys.push(...shapeKeys(v, seen, depth + 1));
		else if (value && typeof value === 'object') keys.push(...shapeKeys(value, seen, depth + 1));
	}
	if (def.shape) {
		for (const v of Object.values(def.shape)) keys.push(...shapeKeys(v, seen, depth + 1));
	}
	return keys;
}

describe('contract shape', () => {
	it('has the expected procedure surface (46 procedures)', () => {
		expect(contractLeaves).toHaveLength(46);
		expect(new Set(contractLeaves.map((l) => l.path)).size).toBe(46);
	});
	it('every procedure has an output schema (Standard Schema / Zod)', () => {
		for (const leaf of contractLeaves) {
			expect(isStandardSchema(leaf.meta.outputSchema), `${leaf.path} output`).toBe(true);
		}
	});
	it('every procedure has an input schema or is a declared no-input procedure', () => {
		const actualNoInput = contractLeaves
			.filter((l) => !l.meta.inputSchema)
			.map((l) => l.path)
			.sort();
		expect(actualNoInput).toEqual([...NO_INPUT].sort());
		for (const leaf of contractLeaves) {
			if (leaf.meta.inputSchema) {
				expect(isStandardSchema(leaf.meta.inputSchema), `${leaf.path} input`).toBe(true);
			}
		}
	});
	it('no input schema accepts a tenant/organization id from the client', () => {
		for (const leaf of contractLeaves) {
			if (!leaf.meta.inputSchema) continue;
			const keys = shapeKeys(leaf.meta.inputSchema);
			for (const forbidden of ['organizationId', 'organization_id', 'tenantId', 'orgId']) {
				expect(keys, `${leaf.path} must not accept ${forbidden}`).not.toContain(forbidden);
			}
		}
	});
	it('schemas actually validate: good input passes, bad input/output fails', async () => {
		const create = byPath(contractLeaves).get('items.create')!.meta;
		const ok = await create.inputSchema['~standard'].validate({
			title: 'x',
			idempotencyKey: '12345678'
		});
		expect(ok.issues).toBeUndefined();
		const bad = await create.inputSchema['~standard'].validate({
			title: '',
			idempotencyKey: 'short'
		});
		expect(bad.issues?.length).toBeGreaterThan(0);
		const health = byPath(contractLeaves).get('health')!.meta;
		const badOut = await health.outputSchema['~standard'].validate({ ok: 'yes' });
		expect(badOut.issues?.length).toBeGreaterThan(0);
	});
});

describe('client/server consistency', () => {
	it('router implements exactly the contract paths — no more, no less', () => {
		expect(routerLeaves.map((l) => l.path).sort()).toEqual(
			contractLeaves.map((l) => l.path).sort()
		);
	});
	it('router uses the very same input/output schema objects as the contract', () => {
		const router = byPath(routerLeaves);
		for (const leaf of contractLeaves) {
			const impl = router.get(leaf.path)!;
			expect(impl.meta.outputSchema, `${leaf.path} output schema`).toBe(leaf.meta.outputSchema);
			expect(impl.meta.inputSchema, `${leaf.path} input schema`).toBe(leaf.meta.inputSchema);
			expect(typeof impl.meta.handler, `${leaf.path} handler`).toBe('function');
		}
	});
	it('the browser client is typed from the same Contract', () => {
		const src = readFileSync(new URL('../../src/lib/rpc-client.ts', import.meta.url), 'utf8');
		expect(src).toContain('ContractRouterClient<Contract>');
		expect(src).toContain('createORPCClient');
		expect(src).toContain('/api/rpc');
	});
	it('a typed client call hits /api/rpc/<path> with the { json } wire shape', async () => {
		const seen: Array<{ url: string; body: string }> = [];
		const link = new RPCLink({
			url: 'http://contract.test/api/rpc',
			fetch: async (request, init) => {
				const req = new Request(request as any, init as any);
				seen.push({ url: req.url, body: await req.clone().text() });
				return new Response(
					JSON.stringify({
						json: { ok: true, service: 'sahlkit-api', time: '2026-12-26T00:00:00.000Z' }
					}),
					{ status: 200, headers: { 'content-type': 'application/json' } }
				);
			}
		});
		const client: ContractRouterClient<Contract> = createORPCClient(link);
		const result = await client.health();
		expect(result).toMatchObject({ ok: true, service: 'sahlkit-api' });
		expect(seen).toHaveLength(1);
		expect(new URL(seen[0].url).pathname).toBe('/api/rpc/health');
	});
});
