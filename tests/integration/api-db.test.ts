/**
 * Integration: the real Hono app + real oRPC router + real Better Auth
 * against a real in-memory libSQL database with the real migrations.
 * No mocks: signup goes through Better Auth's handler, RPC goes through
 * HTTP-shaped requests into createApi({ db, auth }), and tenant/RBAC
 * guards run in SQL exactly as they do on D1.
 */
import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { eq } from 'drizzle-orm';
import { createInMemoryDb } from '../helpers/in-memory-db';
import type { Db } from '../../src/lib/server/db';
import * as schema from '../../src/lib/server/db/schema';
import { getAuth, type Auth } from '../../src/lib/server/auth';
import { createApi } from '../../src/lib/server/api/app';

process.env.BETTER_AUTH_SECRET = 'integration-test-secret-0123456789';
process.env.BETTER_AUTH_URL = 'http://localhost:5173';

let db: Db;
let auth: Auth;
let app: ReturnType<typeof createApi>;
const cookies: Record<string, string> = {};
const userIds: Record<string, string> = {};

async function signup(tag: string, password = 'Correct-Horse-42!x') {
	const email = `${tag}@integration.test`;
	const res = await auth.handler(
		new Request('http://localhost:5173/api/auth/sign-up/email', {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: 'http://localhost:5173' },
			body: JSON.stringify({ name: `User ${tag}`, email, password })
		})
	);
	const setCookie = res.headers.getSetCookie?.() ?? [];
	cookies[tag] = setCookie.map((c) => c.split(';')[0]).join('; ');
	if (res.ok) {
		const rows = await db.select().from(schema.user).where(eq(schema.user.email, email));
		userIds[tag] = rows[0].id;
	}
	return res;
}

async function rpc<T = any>(path: string, input: unknown, as?: string) {
	const res = await app.request(`/api/rpc/${path}`, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			...(as ? { cookie: cookies[as] } : {})
		},
		body: JSON.stringify({ json: input ?? {} })
	});
	const body = (await res.json().catch(() => null)) as any;
	return { status: res.status, body, data: body?.json as T, headers: res.headers };
}

beforeAll(async () => {
	db = await createInMemoryDb();
	auth = getAuth(db);
	app = createApi({ db, auth });
	expect((await signup('owner-a')).status).toBe(200);
	expect((await signup('owner-b')).status).toBe(200);
	expect((await signup('viewer-a')).status).toBe(200);
	const orgA = await rpc('org/create', { name: 'Org A Integration' }, 'owner-a');
	expect(orgA.status).toBe(200);
	const orgB = await rpc('org/create', { name: 'Org B Integration' }, 'owner-b');
	expect(orgB.status).toBe(200);
	// Viewer joins org A with the viewer role (membership row, as an
	// accepted invitation would create).
	await db.insert(schema.membership).values({
		id: crypto.randomUUID(),
		organizationId: orgA.data.tenant.organizationId,
		userId: userIds['viewer-a'],
		role: 'viewer',
		createdAt: new Date()
	});
}, 60_000);

describe('health + rpc plumbing (Hono/oRPC)', () => {
	it('GET /api/health is public and carries x-request-id', async () => {
		const res = await app.request('/api/health');
		expect(res.status).toBe(200);
		expect(((await res.json()) as { ok: boolean }).ok).toBe(true);
		expect(res.headers.get('x-request-id')).toBeTruthy();
	});
	it('rpc health procedure answers without a session', async () => {
		const res = await rpc('health', {});
		expect(res.status).toBe(200);
		expect(res.data).toMatchObject({ ok: true, service: 'sahlkit-api' });
	});
	it('unknown rpc procedure is 404, not 500', async () => {
		const res = await rpc('nope/not-a-procedure', {});
		expect(res.status).toBe(404);
	});
});

describe('auth fails closed', () => {
	it('weak / common / email-equal passwords are rejected at signup', async () => {
		expect((await signup('weak-1', 'short')).status).toBe(400);
		expect((await signup('weak-2', 'password1234')).status).toBe(400);
		expect((await signup('weak-3', 'weak-3@integration.test')).status).toBe(400);
	});
	it('unauthenticated tenant procedures are 401; me returns null tenant', async () => {
		expect((await rpc('items/list', {})).status).toBe(401);
		expect((await rpc('admin/overview', {})).status).toBe(401);
		const me = await rpc('me', {});
		expect(me.status).toBe(200);
		expect(me.data).toEqual({ tenant: null, email: null });
	});
	it('me resolves the tenant from the session only', async () => {
		const me = await rpc('me', {}, 'owner-a');
		expect(me.data.email).toBe('owner-a@integration.test');
		expect(me.data.tenant).toMatchObject({ role: 'owner', organizationName: 'Org A Integration' });
		// A forged organizationId in the input changes nothing (not in schema).
		const forged = await rpc('items/list', { organizationId: 'org-b-forged' }, 'owner-a');
		expect(forged.status).toBe(200);
	});
});

describe('tenant isolation over the API', () => {
	let itemId = '';
	it('org B cannot see, transition, or bulk-transition org A items', async () => {
		const created = await rpc(
			'items/create',
			{ title: 'A secret item', idempotencyKey: 'int-key-a-0001' },
			'owner-a'
		);
		expect(created.status).toBe(200);
		itemId = created.data.item.id;

		const bList = await rpc('items/list', {}, 'owner-b');
		expect(bList.data.items.find((i: any) => i.id === itemId)).toBeUndefined();

		const bTransition = await rpc(
			'items/transition',
			{ id: itemId, to: 'active', expectedVersion: 1 },
			'owner-b'
		);
		expect(bTransition.status).toBe(404);

		const bBulk = await rpc('itemsBulk', { ids: [itemId], to: 'archived' }, 'owner-b');
		expect(bBulk.status).toBe(200);
		expect(bBulk.data.changed).toBe(0);

		const aList = await rpc('items/list', {}, 'owner-a');
		const mine = aList.data.items.find((i: any) => i.id === itemId);
		expect(mine).toMatchObject({ status: 'draft', version: 1 });
	});
	it('idempotent create replays; different payload with same key conflicts', async () => {
		const replay = await rpc(
			'items/create',
			{ title: 'A secret item', idempotencyKey: 'int-key-a-0001' },
			'owner-a'
		);
		expect(replay.status).toBe(200);
		expect(replay.data.item.id).toBe(itemId);
		const conflict = await rpc(
			'items/create',
			{ title: 'different title', idempotencyKey: 'int-key-a-0001' },
			'owner-a'
		);
		expect(conflict.status).toBe(409);
	});
	it('CAS transition: stale expectedVersion conflicts, fresh one wins once', async () => {
		const stale = await rpc(
			'items/transition',
			{ id: itemId, to: 'active', expectedVersion: 99 },
			'owner-a'
		);
		expect(stale.status).toBe(409);
		const ok = await rpc(
			'items/transition',
			{ id: itemId, to: 'active', expectedVersion: 1 },
			'owner-a'
		);
		expect(ok.status).toBe(200);
		expect(ok.data.item).toMatchObject({ status: 'active', version: 2 });
	});
	it('input validation rejects bad payloads before services run', async () => {
		expect(
			(await rpc('items/create', { title: '', idempotencyKey: 'int-key-x-0001' }, 'owner-a')).status
		).toBe(400);
		expect(
			(await rpc('items/create', { title: 'ok', idempotencyKey: 'short' }, 'owner-a')).status
		).toBe(400);
		expect((await rpc('org/create', { name: 'x' }, 'owner-a')).status).toBe(400);
	});
});

describe('RBAC over the API', () => {
	it('viewer can read items but cannot write, invite, or open admin/billing', async () => {
		expect((await rpc('items/list', {}, 'viewer-a')).status).toBe(200);
		expect(
			(
				await rpc(
					'items/create',
					{ title: 'viewer write', idempotencyKey: 'int-key-v-0001' },
					'viewer-a'
				)
			).status
		).toBe(403);
		expect(
			(await rpc('members/invite', { email: 'x@test.dev', role: 'member' }, 'viewer-a')).status
		).toBe(403);
		expect((await rpc('admin/overview', {}, 'viewer-a')).status).toBe(403);
		expect((await rpc('billing/status', {}, 'viewer-a')).status).toBe(403);
		expect((await rpc('org/rename', { name: 'Viewer Rename' }, 'viewer-a')).status).toBe(403);
	});
	it('owner can open admin overview and billing status', async () => {
		const overview = await rpc('admin/overview', {}, 'owner-a');
		expect(overview.status).toBe(200);
		expect(overview.data.kpis.itemsTotal).toBeGreaterThanOrEqual(1);
		const billing = await rpc('billing/status', {}, 'owner-a');
		expect(billing.status).toBe(200);
		expect(billing.data.mode).toBe('none');
	});
});
