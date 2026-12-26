import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig, lazyPlugins } from 'vite-plus';
import { imagetools } from 'vite-imagetools';
import { CSP_ENFORCED, CSP_REPORT_ONLY } from './src/lib/csp.ts';

// SvelteKit 3: config lives in the Vite plugin (no svelte.config.js).
// Vite+ (vp) unifies Vite/Rolldown, Vitest, Oxlint, Oxfmt: vp dev|build|test|check.
// Alchemy deploys set ALCHEMY_DEPLOY=1 (adapter skipped, cloudflare:workers external).
export default defineConfig({
	fmt: {
		useTabs: true,
		singleQuote: true,
		semi: true,
		trailingComma: 'none',
		printWidth: 100,
		ignorePatterns: [
			'migrations/**',
			'pnpm-lock.yaml',
			'.svelte-kit/**',
			'src/lib/paraglide/**',
			'storybook-static/**'
		]
	},
	lint: {
		jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
		rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
		ignorePatterns: ['storybook-static/**', '.svelte-kit/**', 'src/lib/paraglide/**'],
		options: { typeAware: true, typeCheck: true }
	},
	plugins: lazyPlugins(() => [
		// Image pipeline (docs/assets.md): a plain raster import is made suitable
		// automatically — AVIF/WebP/JPEG at capped widths, quality 75, picture
		// object with intrinsic w/h. An import with its own query directives
		// (e.g. `?w=800&format=webp`, `?url` for OG) is respected as-is.
		// Source size is never rejected; scripts/check-assets.mjs gates only
		// what remains unsuitable in the build output.
		imagetools({
			defaultDirectives: async (url, metadata) => {
				if (url.search) return new URLSearchParams();
				const { width } = await metadata();
				const widths = [400, 800, 1200, 1600].filter((w) => w < (width ?? 0));
				if (width && width <= 1600 && !widths.includes(width)) widths.push(width);
				return new URLSearchParams({
					w: widths.join(';'),
					format: 'avif;webp;jpg',
					quality: '75',
					as: 'picture'
				});
			}
		}),
		tailwindcss(),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			strategy: ['cookie', 'baseLocale'] // Arabic-first default; toggle sets the cookie
		}),
		sveltekit({
			adapter: process.env.ALCHEMY_DEPLOY ? undefined : adapter(),
			preprocess: vitePreprocess(),
			// SvelteKit 3 removed $lib; shadcn-svelte registry code imports it.
			alias: { $lib: 'src/lib' },
			// CSP enforced gradually (src/lib/csp.ts, docs/security.md):
			// safe subset enforced now, strict target report-only until
			// production violations are zero. Kit adds nonce/hash sources.
			csp: { mode: 'auto', directives: CSP_ENFORCED, reportOnly: CSP_REPORT_ONLY }
		})
	]),
	server: { port: 5173, host: true },
	build: {
		// Never inline images (or other assets) as base64 into JS chunks:
		// anything over 4 KB is emitted as a hashed, immutable-cached file.
		assetsInlineLimit: 4096,
		...(process.env.ALCHEMY_DEPLOY ? { rolldownOptions: { external: ['cloudflare:workers'] } } : {})
	},
	test: {
		include: ['tests/**/*.test.ts'],
		// Tests are never production, whatever deploy vars leak into the
		// process (adapter-cloudflare syncs cloudflare.config.ts bindings).
		env: { ENVIRONMENT: 'test' }
	}
});
