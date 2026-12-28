#!/usr/bin/env node
// @ts-nocheck — standalone Node script, not app code
// Stitch MCP client (Zeyad, 2026-12-27): export-for-agent, done right.
//
// Stitch's "Export → Agent" generates a prompt that tells a coding agent to
// pull screens through the Stitch MCP server (https://stitch.googleapis.com/mcp)
// with get_screen, matching the visual design exactly. Export is capped at
// 16 screens per batch, so a 69-screen project is pulled in batches of 16.
//
// Auth: a Stitch API key (starts with AQ) created in Stitch settings
// (profile → Stitch settings → API Keys → Create API Key), sent as the
// X-Goog-Api-Key header. The key lives ONLY in the STITCH_API_KEY env var /
// secure vault — never in this repo. Without it the server answers 401 and
// this script says so plainly instead of pretending screens were fetched.
//
// Usage:
//   STITCH_API_KEY=... node scripts/stitch-mcp.mjs list-tools
//   STITCH_API_KEY=... node scripts/stitch-mcp.mjs list-screens <projectId>
//   STITCH_API_KEY=... node scripts/stitch-mcp.mjs pull <projectId> [outDir]
// pull = list_screens, then get_screen in batches of 16, saving each screen
// verbatim (code.html + screen.json + screenshot when returned) under
// docs/design/stitch-export/agent/<screen-slug>/ plus a manifest.json.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ENDPOINT = 'https://stitch.googleapis.com/mcp';
const BATCH = 16; // Stitch export-for-agent cap per batch
const key = process.env.STITCH_API_KEY;

if (!key) {
	console.error(
		'STITCH_API_KEY is not set. Create a key in Stitch settings ' +
			'(profile → Stitch settings → API Keys → Create API Key) and pass it ' +
			'via the environment / secure vault. Nothing was fetched.'
	);
	process.exit(2);
}

let rpcId = 0;
let sessionId = null;
async function rpc(method, params) {
	const res = await fetch(ENDPOINT, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			accept: 'application/json, text/event-stream',
			'X-Goog-Api-Key': key,
			...(sessionId ? { 'mcp-session-id': sessionId } : {})
		},
		signal: AbortSignal.timeout(60_000),
		body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params })
	});
	sessionId = res.headers.get('mcp-session-id') ?? sessionId;
	const text = await res.text();
	if (!res.ok) throw new Error(`Stitch MCP ${method} -> HTTP ${res.status}: ${text.slice(0, 400)}`);
	// Streamable HTTP may answer as SSE; take the last data: line.
	const line =
		text.startsWith('event:') || text.includes('\ndata:')
			? text
					.split('\n')
					.filter((l) => l.startsWith('data:'))
					.at(-1)
					?.slice(5)
			: text;
	const json = JSON.parse(line);
	if (json.error)
		throw new Error(`Stitch MCP ${method}: ${JSON.stringify(json.error).slice(0, 400)}`);
	return json.result;
}

const callTool = (name, args) => rpc('tools/call', { name, arguments: args });
const slug = (s) =>
	String(s || 'screen')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 80) || 'screen';

async function main() {
	const [cmd, projectId, outArg] = process.argv.slice(2);
	await rpc('initialize', {
		protocolVersion: '2025-03-26',
		capabilities: {},
		clientInfo: { name: 'sahlkit-stitch-mcp', version: '1.0.0' }
	});

	if (cmd === 'list-tools') {
		const { tools } = await rpc('tools/list', {});
		console.log(tools.map((t) => t.name).join('\n'));
		return;
	}
	if (!projectId) throw new Error('projectId required (numeric, e.g. 8792412026567118435)');

	if (cmd === 'list-screens') {
		console.log(JSON.stringify(await callTool('list_screens', { projectId }), null, 2));
		return;
	}
	if (cmd === 'pull') {
		const outDir = outArg || 'docs/design/stitch-export/agent';
		const listed = await callTool('list_screens', { projectId });
		const screens =
			listed?.structuredContent?.screens ??
			listed?.screens ??
			JSON.parse(listed?.content?.[0]?.text ?? '{}').screens ??
			[];
		if (!screens.length)
			throw new Error(`list_screens returned no screens: ${JSON.stringify(listed).slice(0, 400)}`);
		const manifest = {
			projectId,
			pulledAt: new Date().toISOString(),
			batchSize: BATCH,
			screens: []
		};
		for (let i = 0; i < screens.length; i += BATCH) {
			const batch = screens.slice(i, i + BATCH);
			console.log(
				`batch ${i / BATCH + 1}: screens ${i + 1}-${i + batch.length} of ${screens.length}`
			);
			for (const screen of batch) {
				// Verified 2026-12-27 against the live MCP: get_screen takes the
				// resource name projects/{id}/screens/{screen}; the HTML itself
				// comes from download_file on htmlCode.name -> structuredContent.html.
				const detail = await callTool('get_screen', { name: screen.name });
				const sc = detail?.structuredContent ?? screen;
				const dir = join(outDir, slug(screen.title ?? screen.name));
				await mkdir(dir, { recursive: true });
				await writeFile(join(dir, 'screen.json'), JSON.stringify(sc, null, 2));
				let html = null;
				const fileName = sc?.htmlCode?.name ?? screen.htmlCode?.name;
				if (fileName) {
					const dl = await callTool('download_file', { name: fileName });
					html = dl?.structuredContent?.html ?? null;
					if (!html && dl?.content?.[0]?.text) {
						try {
							html = JSON.parse(dl.content[0].text).html ?? null;
						} catch {}
					}
				}
				if (html) await writeFile(join(dir, 'code.html'), html);
				manifest.screens.push({
					name: screen.name,
					title: screen.title ?? null,
					deviceType: screen.deviceType ?? null,
					dir,
					htmlBytes: html ? Buffer.byteLength(html) : 0
				});
			}
		}
		await mkdir(outDir, { recursive: true });
		await writeFile(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
		console.log(`pulled ${manifest.screens.length} screens -> ${outDir}/manifest.json`);
		return;
	}
	throw new Error(`unknown command: ${cmd} (list-tools | list-screens | pull)`);
}

main().catch((e) => {
	console.error(e.message);
	process.exit(1);
});
