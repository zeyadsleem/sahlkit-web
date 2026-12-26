/**
 * MSW handlers at the network boundary (Steve Kinney lesson): tests and
 * Storybook mock HTTP, never internal functions. The shapes below are the
 * real oRPC wire format (`{ json: ... }` on POST /api/rpc/<path>) and the
 * real /api/health payload, so a contract drift breaks these tests.
 * Happy path by default; a test/story overrides per-case with
 * `server.use(...)` / `parameters.msw.handlers` and resetHandlers restores.
 */
import { http, HttpResponse } from 'msw';

export const mockItems = [
	{
		id: 'item-1',
		title: 'حجز قاعة الاجتماعات',
		status: 'active',
		version: 2,
		createdAt: '2026-12-20T09:00:00.000Z',
		updatedAt: '2026-12-21T09:00:00.000Z'
	},
	{
		id: 'item-2',
		title: 'متابعة عميل جديد',
		status: 'draft',
		version: 1,
		createdAt: '2026-12-22T09:00:00.000Z',
		updatedAt: '2026-12-22T09:00:00.000Z'
	}
] as const;

export const handlers = [
	http.get('*/api/health', () =>
		HttpResponse.json({
			ok: true,
			service: 'sahlkit-api',
			time: '2026-12-26T00:00:00.000Z',
			checks: { api: 'ok', db: 'ok' }
		})
	),
	http.post('*/api/rpc/health', () =>
		HttpResponse.json({
			json: { ok: true, service: 'sahlkit-api', time: '2026-12-26T00:00:00.000Z' }
		})
	),
	http.post('*/api/rpc/items/list', () => HttpResponse.json({ json: { items: mockItems } })),
	http.post('*/api/rpc/notifications/list', () =>
		HttpResponse.json({
			json: {
				notifications: [
					{
						id: 'notif-1',
						type: 'booking',
						title: 'حجز جديد',
						body: 'وصل حجز جديد لليوم',
						href: '/admin',
						read: false,
						createdAt: '2026-12-26T08:00:00.000Z'
					}
				],
				unread: 1
			}
		})
	)
];

/** Reusable per-test override: the items endpoint fails like production. */
export const itemsErrorHandler = http.post('*/api/rpc/items/list', () =>
	HttpResponse.json({ json: { code: 'INTERNAL_SERVER_ERROR', message: 'boom' } }, { status: 500 })
);
