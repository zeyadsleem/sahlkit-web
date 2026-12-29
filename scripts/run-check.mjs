#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it in CI
/** Run generate:i18n + svelte-kit sync + svelte-check; on failure in
 * GitHub Actions, surface the last output lines as an annotation so
 * agents can act without log access. */
import { spawnSync } from 'node:child_process';

const steps = [
	['pnpm', ['run', 'generate:i18n']],
	['./node_modules/.bin/svelte-kit', ['sync']],
	['./node_modules/.bin/svelte-check', ['--tsconfig', './tsconfig.json']]
];
for (const [cmd, args] of steps) {
	const result = spawnSync(cmd, args, { encoding: 'utf8' });
	process.stdout.write(result.stdout ?? '');
	process.stderr.write(result.stderr ?? '');
	if (result.status !== 0) {
		if (process.env.GITHUB_ACTIONS) {
			const all = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.split('\n').filter(Boolean);
			const errors = all.filter((l) => /Error:|error/i.test(l)).slice(0, 8);
			const lines = (errors.length ? errors : all.slice(-8)).join(' | ').slice(0, 3000);
			console.log(
				`::error::check step failed: ${lines.replaceAll('%', '%25').replaceAll('\r', ' ')}`
			);
		}
		process.exit(result.status ?? 1);
	}
}
