#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it in CI
/** Run svelte-check; on failure in GitHub Actions, surface the first
 * error lines as an annotation so agents can act without log access. */
import { spawnSync } from 'node:child_process';

const result = spawnSync('./node_modules/.bin/svelte-check', ['--tsconfig', './tsconfig.json'], {
	encoding: 'utf8'
});
process.stdout.write(result.stdout ?? '');
process.stderr.write(result.stderr ?? '');
if (result.status !== 0 && process.env.GITHUB_ACTIONS) {
	const lines = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
		.split('\n')
		.filter((l) => /Error:|error/i.test(l))
		.slice(0, 8)
		.join(' | ')
		.slice(0, 3000);
	console.log(`::error::svelte-check failed: ${lines}`);
}
process.exit(result.status ?? 1);
