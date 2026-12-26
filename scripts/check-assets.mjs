#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it in CI
/**
 * Asset gate — OUTPUT ONLY (docs/assets.md). Source images are never rejected:
 * vite-imagetools makes them suitable automatically (AVIF/WebP/JPEG, capped
 * widths, quality 75). This gate fails only when something unsuitable remains
 * in the build output:
 *   1. a client JS chunk over 350 KB gzip (current largest ≈ 85 KB; a base64
 *      image inlined into a chunk blows past this immediately),
 *   2. a data:image base64 payload over 8 KB inside output JS/HTML
 *      (assetsInlineLimit is 4 KB, so this means something bypassed Vite),
 *   3. an emitted image over 300 KB after optimization (fix: smaller widths
 *      or lower quality via explicit directives, e.g. `?w=400;800&quality=65`).
 * Usage: node scripts/check-assets.mjs [outputDir]  (default .svelte-kit/output/client)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_CHUNK_GZIP = 350 * 1024;
const MAX_DATA_URI = 8 * 1024;
const MAX_IMAGE = 300 * 1024;
const dir = process.argv[2] ?? '.svelte-kit/output/client';
if (!existsSync(dir)) {
	console.error(`check-assets: ${dir} not found — run \`pnpm run build\` first`);
	process.exit(1);
}
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const files = readdirSync(dir, { recursive: true })
	.map((f) => join(dir, f.toString()))
	.filter((f) => statSync(f).isFile());

let failures = 0;
let largest = { file: '(none)', gzip: 0 };
let jsCount = 0;
let imageCount = 0;
for (const file of files) {
	const rel = relative(dir, file);
	if (/\.(js|mjs)$/.test(file)) {
		jsCount++;
		const buf = readFileSync(file);
		const gz = gzipSync(buf, { level: 9 }).length;
		if (gz > largest.gzip) largest = { file: rel, gzip: gz };
		if (gz > MAX_CHUNK_GZIP) {
			console.error(
				`ASSETS ${rel}: JS chunk ${kb(gz)} gzip > ${kb(MAX_CHUNK_GZIP)} limit. ` +
					'Likely an inlined/base64 image or an oversized dependency — import images ' +
					'plainly (imagetools emits hashed files) and code-split the rest.'
			);
			failures++;
		}
	}
	if (/\.(js|mjs|html)$/.test(file)) {
		const text = readFileSync(file, 'utf8');
		for (const m of text.matchAll(/data:image\/[a-z+.-]+;base64,([A-Za-z0-9+/=]+)/g)) {
			const bytes = Math.floor((m[1].length * 3) / 4);
			if (bytes > MAX_DATA_URI) {
				console.error(
					`ASSETS ${rel}: data:image base64 payload ${kb(bytes)} > ${kb(MAX_DATA_URI)} limit. ` +
						'Import the image file instead of inlining it; imagetools will emit ' +
						'AVIF/WebP files under /_app/immutable/ with a year-long cache.'
				);
				failures++;
			}
		}
	}
	if (/\.(avif|webp|jpe?g|png|gif)$/i.test(file)) {
		imageCount++;
		const size = statSync(file).size;
		if (size > MAX_IMAGE) {
			console.error(
				`ASSETS ${rel}: emitted image ${kb(size)} > ${kb(MAX_IMAGE)} limit after optimization. ` +
					'Use explicit directives with smaller widths/quality, e.g. ' +
					"`import img from './hero.jpg?w=400;800;1200&format=avif;webp;jpg&quality=65&as=picture'`."
			);
			failures++;
		}
	}
}

// Versioned cache: adapter-cloudflare generates _headers with a 1-year
// immutable rule for /_app/immutable/* (hashed names). Verify it when the
// scanned dir (or the adapter output) carries one; static/_headers also counts.
const headerCandidates = [
	join(dir, '_headers'),
	'.cloudflare/output/v1/workers/default/assets/_headers',
	'.wrangler-dist/assets/_headers',
	'static/_headers'
];
const headersFile = headerCandidates.find((f) => existsSync(f));
if (headersFile) {
	const headers = readFileSync(headersFile, 'utf8');
	if (!/\/_app\/immutable\/\*[\s\S]*?immutable[\s\S]*?max-age=31536000/.test(headers)) {
		console.error(
			`ASSETS ${headersFile}: missing 1-year immutable Cache-Control for /_app/immutable/*`
		);
		failures++;
	}
} else if (!process.argv[2]) {
	console.error(
		'ASSETS: no _headers found — immutable cache rule for /_app/immutable/* unverified'
	);
	failures++;
}

if (failures) {
	console.error(`check-assets: ${failures} violation(s) in ${dir}`);
	process.exit(1);
}
console.log(
	`check-assets: OK — ${jsCount} JS chunks (largest ${largest.file} ${kb(largest.gzip)} gzip / ${kb(MAX_CHUNK_GZIP)}), ` +
		`${imageCount} emitted images (limit ${kb(MAX_IMAGE)} each), no data:image > ${kb(MAX_DATA_URI)}` +
		(headersFile ? `, immutable cache verified in ${headersFile}` : '')
);
