#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it
/**
 * Failure dossier: turn Playwright's JSON report into a short Markdown
 * summary an agent (or human) can act on without opening the HTML report:
 * which test, which project, the first error lines, and where the
 * trace/screenshot/video attachments live.
 * Usage: node scripts/failure-dossier.mjs [results.json] [out.md]
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const input = process.argv[2] ?? 'test-results/results.json';
const output = process.argv[3] ?? 'test-results/failure-dossier.md';

if (!existsSync(input)) {
	console.error(`failure-dossier: ${input} not found — run pnpm run test:e2e first.`);
	process.exit(1);
}

const report = JSON.parse(readFileSync(input, 'utf8'));
const failures = [];
let passed = 0;
let skipped = 0;

function walkSuite(suite, trail = []) {
	for (const spec of suite.specs ?? []) {
		for (const test of spec.tests ?? []) {
			const last = test.results?.[test.results.length - 1];
			if (!last) continue;
			if (last.status === 'passed') passed++;
			else if (last.status === 'skipped') skipped++;
			else {
				failures.push({
					title: [...trail, suite.title, spec.title].filter(Boolean).join(' › '),
					file: spec.file,
					line: spec.line,
					project: test.projectName ?? test.projectId ?? '',
					status: last.status,
					retries: test.results.length - 1,
					durationMs: last.duration,
					error: (last.error?.message ?? last.errors?.[0]?.message ?? '')
						.replace(new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g'), '')
						.split('\n')
						.slice(0, 12)
						.join('\n'),
					attachments: (last.attachments ?? [])
						.filter((a) => a.path)
						.map((a) => `${a.name}: ${a.path}`)
				});
			}
		}
	}
	for (const child of suite.suites ?? []) walkSuite(child, [...trail, suite.title].filter(Boolean));
}
for (const suite of report.suites ?? []) walkSuite(suite);

const lines = [
	'# Playwright failure dossier',
	'',
	`Generated ${new Date().toISOString()} from \`${input}\`.`,
	`Passed: ${passed} · Failed/timed out: ${failures.length} · Skipped: ${skipped}`,
	''
];
if (failures.length === 0) {
	lines.push('No failures. 🎉');
} else {
	for (const f of failures) {
		lines.push(
			`## ❌ ${f.title}`,
			'',
			`- File: \`${f.file}:${f.line}\` · Project: \`${f.project}\` · Status: ${f.status} · Retries: ${f.retries} · Duration: ${Math.round(f.durationMs ?? 0)}ms`,
			...(f.attachments.length
				? ['- Attachments:', ...f.attachments.map((a) => `  - \`${a}\``)]
				: [
						'- Attachments: none (trace/screenshot/video retain-on-failure should have produced some)'
					]),
			'',
			'```',
			f.error || '(no error message in report)',
			'```',
			''
		);
	}
	lines.push(
		'Next step for the agent: open the trace with `npx playwright show-trace <trace.zip>`,',
		'look at the screenshot/video, fix the root cause, rerun only the failing spec,',
		'then regenerate this dossier.'
	);
}
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, lines.join('\n') + '\n');
console.log(`failure-dossier: ${failures.length} failure(s), ${passed} passed → ${output}`);
if (process.env.GITHUB_ACTIONS && failures.length > 0) {
	const summary = failures
		.map((f) => `${f.title} (${f.file}:${f.line}, ${f.project}): ${f.error.split('\n')[0]}`)
		.join(' | ')
		.slice(0, 3000);
	console.log(`::error::E2E failures: ${summary}`);
}
