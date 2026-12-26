import type { RequestHandler } from './$types';

const PUBLIC_PATHS = ['/', '/login', '/signup', '/forgot-password'];

/** Sitemap for public pages only — app pages are auth-walled and noindex. */
export const GET: RequestHandler = ({ url }) => {
	const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PUBLIC_PATHS.map((p) => `  <url><loc>${url.origin}${p}</loc></url>`).join('\n')}
</urlset>`;
	return new Response(body, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};
