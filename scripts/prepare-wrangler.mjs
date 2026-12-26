#!/usr/bin/env node
// @ts-nocheck — plain Node script
/**
 * adapter-cloudflare 10 emits Cloudflare "build output" (.cloudflare/output)
 * aimed at `cf deploy`, and wrangler refuses to deploy while it exists.
 * SahlKit's default deploy is wrangler, so stage bundle+assets into
 * .wrangler-dist/ and remove the cf output dir (regenerated on every build).
 */
import { cpSync, rmSync, existsSync } from 'node:fs';
const src = '.cloudflare/output/v1/workers/default';
if (!existsSync(`${src}/bundle/index.js`)) {
	console.error('prepare-wrangler: run `pnpm run build` first');
	process.exit(1);
}
rmSync('.wrangler-dist', { recursive: true, force: true });
cpSync(`${src}/bundle`, '.wrangler-dist/bundle', { recursive: true });
cpSync(`${src}/assets`, '.wrangler-dist/assets', { recursive: true });
rmSync('.cloudflare/output', { recursive: true, force: true });
console.log('prepare-wrangler: staged .wrangler-dist/{bundle,assets}');
