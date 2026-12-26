/**
 * Content-Security-Policy, enforced gradually and safely (docs/security.md).
 *
 * Phase 1 (enforced now): every directive that cannot break the app's own
 * inline script/style — object/base/frame/form restrictions plus resource
 * allowlists (the app loads nothing cross-origin: local fonts, no embeds).
 * Phase 2 (report-only target): default/script/style-src 'self' with
 * SvelteKit nonces/hashes. It stays report-only until violations are zero
 * in production logs — the known blocker is mode-watcher's inline theme
 * script, which needs the Kit nonce plumbed through before script-src can
 * be enforced without a theme flash. Inline style *attributes* are
 * permanent (components set style="…" for layout), hence
 * style-src-attr 'unsafe-inline' in the target; style *elements* are not.
 *
 * Single source of truth: vite.config.ts feeds both maps to SvelteKit's
 * csp config (page responses, nonce/hash augmentation), and
 * hooks.server.ts stamps the enforced subset on non-page responses
 * (API/auth) that Kit's renderer never touches.
 */
export const CSP_ENFORCED: Record<string, string[]> = {
	'object-src': ['none'],
	'base-uri': ['self'],
	'frame-ancestors': ['none'],
	'form-action': ['self'],
	'frame-src': ['none'],
	'img-src': ['self', 'data:', 'blob:'],
	'font-src': ['self', 'data:'],
	'connect-src': ['self'],
	'manifest-src': ['self'],
	'media-src': ['self', 'data:', 'blob:'],
	'worker-src': ['self', 'blob:']
};

export const CSP_REPORT_ONLY: Record<string, string[]> = {
	// SvelteKit refuses report-only without a report destination (500s
	// every page); violations land in our own bounded log endpoint.
	'report-uri': ['/api/csp-reports'],
	'default-src': ['self'],
	'script-src': ['self'],
	'style-src': ['self'],
	'style-src-attr': ['unsafe-inline'],
	...CSP_ENFORCED
};

const QUOTED = new Set(['self', 'none', 'unsafe-inline', 'unsafe-eval', 'strict-dynamic']);

/** Serialize a directive map to a header value (Kit does this for pages). */
export function cspHeaderValue(directives: Record<string, string[]>): string {
	return Object.entries(directives)
		.map(
			([name, sources]) => `${name} ${sources.map((s) => (QUOTED.has(s) ? `'${s}'` : s)).join(' ')}`
		)
		.join('; ');
}

export const CSP_ENFORCED_HEADER = cspHeaderValue(CSP_ENFORCED);
