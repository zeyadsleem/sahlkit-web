#!/usr/bin/env node
// @ts-nocheck — plain Node script
/**
 * adapter-cloudflare 10 emits Cloudflare "build output" (.cloudflare/output)
 * aimed at `cf deploy`, and wrangler refuses to deploy while it exists.
 * SahlKit's default deploy is wrangler, so stage bundle+assets into
 * .wrangler-dist/ and remove the cf output dir (regenerated on every build).
 *
 * It also adds the Cron Trigger `scheduled` handler the adapter does not
 * emit: wrangler.jsonc triggers.crons fires every 5 minutes and the
 * handler calls the app's own secret-guarded POST /api/internal/outbox-drain
 * through the fetch handler, so the outbox drains durably with zero user
 * traffic and zero extra keys (shared secret = BETTER_AUTH_SECRET, already
 * required in production). If the adapter's entry shape ever changes, this
 * script fails the deploy loudly instead of silently losing the cron.
 */
import { cpSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SCHEDULED_WRAPPER = `
// --- SahlKit: Cron Trigger scheduled handler (scripts/prepare-wrangler.mjs)
export default {
	fetch: __sahlkit_fetch_handler.fetch,
	async scheduled(event, env, ctx) {
		const request = new Request('https://sahlkit.internal/api/internal/outbox-drain', {
			method: 'POST',
			headers: { 'x-sahlkit-cron': env.BETTER_AUTH_SECRET ?? '' }
		});
		const response = await __sahlkit_fetch_handler.fetch(request, env, ctx);
		if (!response.ok) {
			// Fail the cron invocation visibly; never pretend mail drained.
			throw new Error('outbox cron drain failed: HTTP ' + response.status);
		}
	}
};
`;

/** Wrap the adapter entry's default export with a scheduled handler. */
export function patchWorkerEntry(source) {
	if (source.includes('__sahlkit_fetch_handler')) return source; // idempotent
	const marker = 'export default {';
	const count = source.split(marker).length - 1;
	if (count !== 1) {
		throw new Error(
			`prepare-wrangler: expected exactly one "${marker}" in the adapter bundle, found ${count}; ` +
				'the scheduled (cron) handler was NOT added — inspect the adapter output and update scripts/prepare-wrangler.mjs'
		);
	}
	return source.replace(marker, 'const __sahlkit_fetch_handler = {') + SCHEDULED_WRAPPER;
}

function main() {
	const src = '.cloudflare/output/v1/workers/default';
	if (!existsSync(`${src}/bundle/index.js`)) {
		console.error('prepare-wrangler: run `pnpm run build` first');
		process.exit(1);
	}
	rmSync('.wrangler-dist', { recursive: true, force: true });
	cpSync(`${src}/bundle`, '.wrangler-dist/bundle', { recursive: true });
	cpSync(`${src}/assets`, '.wrangler-dist/assets', { recursive: true });
	rmSync('.cloudflare/output', { recursive: true, force: true });
	const entry = '.wrangler-dist/bundle/index.js';
	writeFileSync(entry, patchWorkerEntry(readFileSync(entry, 'utf8')));
	console.log('prepare-wrangler: staged .wrangler-dist/{bundle,assets} + scheduled cron handler');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
