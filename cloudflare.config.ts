import { bindings, defineConfig } from 'cf/config';
/** Default deploy path config (adapter-cloudflare 10 + wrangler). Alchemy is optional. Secret is set via `wrangler secret put BETTER_AUTH_SECRET`, never declared here so zero-key local runs work. */
export default defineConfig({
	worker: {
		name: 'sahlkit-web',
		compatibilityDate: '2026-12-01',
		compatibilityFlags: ['nodejs_compat'],
		env: {
			DB: bindings.d1({ name: 'sahlkit-db' }),
			BETTER_AUTH_URL: bindings.text('https://sahlkit-web.example.workers.dev'),
			PAYMENT_MODE: bindings.text('none'),
			EMAIL_MODE: bindings.text('log')
		}
	}
});
