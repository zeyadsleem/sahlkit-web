/**
 * WebMCP: safe read/search/navigation tools only, feature-detected,
 * fail-closed. No money, delete, send, or approve tools — agents can look
 * and navigate, humans confirm anything consequential.
 */
import { normalizePhone, renderWhatsappTemplate, whatsappLink } from './domain/whatsapp.ts';

type Tool = {
	name: string;
	description: string;
	inputSchema: Record<string, unknown>;
	execute: (input: Record<string, string>) => Promise<unknown>;
};

const pages: Record<string, string> = {
	home: '/',
	login: '/login',
	signup: '/signup',
	admin: '/admin',
	examples: '/examples',
	account: '/account',
	notifications: '/notifications'
};

export function registerWebMcpTools() {
	const mc = (document as Document & { modelContext?: { registerTool: (t: Tool) => void } })
		.modelContext;
	if (!mc?.registerTool) return;
	const tools: Tool[] = [
		{
			name: 'sahlkit_navigate',
			description: 'Navigate to a SahlKit page',
			inputSchema: {
				type: 'object',
				properties: { page: { type: 'string', enum: Object.keys(pages) } },
				required: ['page']
			},
			execute: async ({ page }) => {
				const target = pages[page];
				if (!target) return { ok: false, error: 'unknown page' };
				location.href = target;
				return { ok: true, page };
			}
		},
		{
			name: 'sahlkit_open_examples',
			description: 'Open the deletable booking/store/manual-payment examples page',
			inputSchema: { type: 'object', properties: {} },
			execute: async () => {
				location.href = '/examples';
				return { ok: true };
			}
		},
		{
			name: 'sahlkit_search',
			description: 'Search the signed-in organization (items, members, notifications) — read-only',
			inputSchema: {
				type: 'object',
				properties: { q: { type: 'string', maxLength: 100 } },
				required: ['q']
			},
			execute: async ({ q }) => {
				const { rpc } = await import('./rpc-client.ts');
				return rpc.search.query({ q: String(q ?? '').slice(0, 100) });
			}
		},
		{
			name: 'sahlkit_public_tenant',
			description: 'Read a public tenant page by slug (brand, products, WhatsApp) — read-only',
			inputSchema: {
				type: 'object',
				properties: { slug: { type: 'string', maxLength: 80 } },
				required: ['slug']
			},
			execute: async ({ slug }) => {
				const { rpc } = await import('./rpc-client.ts');
				return rpc.publicTenant.get({ slug: String(slug ?? '') });
			}
		},
		{
			name: 'sahlkit_open_public_tenant',
			description: 'Navigate to a public tenant page /t/{slug}',
			inputSchema: {
				type: 'object',
				properties: { slug: { type: 'string', maxLength: 80 } },
				required: ['slug']
			},
			execute: async ({ slug }) => {
				const safe = String(slug ?? '').replace(/[^a-zA-Z0-9-_]/g, '');
				if (!safe) return { ok: false, error: 'invalid slug' };
				location.href = `/t/${safe}`;
				return { ok: true, slug: safe };
			}
		},
		{
			name: 'sahlkit_whatsapp_link',
			description:
				'Build a wa.me link from a booking-reminder template (ar/en). Returns the link only — a human sends it.',
			inputSchema: {
				type: 'object',
				properties: {
					phone: { type: 'string', maxLength: 20 },
					name: { type: 'string', maxLength: 120 },
					when: { type: 'string', maxLength: 120 },
					locale: { type: 'string', enum: ['ar', 'en'] }
				},
				required: ['phone']
			},
			execute: async ({ phone, name, when, locale }) => {
				if (!normalizePhone(String(phone ?? ''))) return { ok: false, error: 'invalid phone' };
				const message = renderWhatsappTemplate('booking_reminder', locale === 'en' ? 'en' : 'ar', {
					name: name ?? '',
					when: when ?? ''
				});
				return { ok: true, message, link: whatsappLink(String(phone), message) };
			}
		},
		{
			name: 'sahlkit_list_components',
			description:
				'List the template UI components (name/category/story) from the machine-readable manifest — read-only',
			inputSchema: {
				type: 'object',
				properties: { category: { type: 'string', maxLength: 40 } }
			},
			execute: async ({ category }) => {
				const { componentManifest } = await import('./components/ui/manifest.ts');
				const list = category
					? componentManifest.filter((c) => c.category === category)
					: componentManifest;
				return { ok: true, count: list.length, components: list };
			}
		},
		{
			name: 'sahlkit_list_example_products',
			description: 'List store example variants (250/500/1000g) for the signed-in org — read-only',
			inputSchema: {
				type: 'object',
				properties: { q: { type: 'string', maxLength: 100 } }
			},
			execute: async ({ q }) => {
				const { rpc } = await import('./rpc-client.ts');
				return rpc.examples.store.variants({ q: String(q ?? '').slice(0, 100) });
			}
		}
	];
	for (const tool of tools) {
		try {
			mc.registerTool(tool);
		} catch {
			/* experimental API — never break the page */
		}
	}
}
