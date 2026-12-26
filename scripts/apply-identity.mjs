#!/usr/bin/env node
// @ts-nocheck — plain Node script, checked by running it
// Apply / list / check identity presets. Usage:
//   node scripts/apply-identity.mjs --list
//   node scripts/apply-identity.mjs --preset layl [--radius 0.75rem] [--spacing 0.24rem]
//   node scripts/apply-identity.mjs --check        (contrast-gate every preset)
// Writes src/identity.css (the only file a project edits for its look) and
// regenerates src/lib/theme/presets/*.css from scripts/identity-presets.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRESETS, renderPresetCss, checkPreset } from './identity-presets.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const get = (flag) => {
	const i = args.indexOf(flag);
	return i >= 0 ? args[i + 1] : undefined;
};

if (args.includes('--list')) {
	for (const [name, p] of Object.entries(PRESETS))
		console.log(
			`${name}\t${p.label}\tradius=${p.radius} spacing=${p.spacing} font=${p.font} shadow=${p.shadow}`
		);
	process.exit(0);
}

const failures = Object.keys(PRESETS).flatMap((n) => checkPreset(n));
if (failures.length) {
	console.error('Identity contrast gate FAILED:\n' + failures.join('\n'));
	process.exit(1);
}
if (args.includes('--check')) {
	console.log(
		`Identity contrast gate OK: ${Object.keys(PRESETS).length} presets x light/dark, all pairs >= 4.5`
	);
	process.exit(0);
}

const preset = get('--preset') ?? 'sahl';
if (!PRESETS[preset]) {
	console.error(`Unknown preset "${preset}". Known: ${Object.keys(PRESETS).join(', ')}`);
	process.exit(1);
}
let css = renderPresetCss(preset);
const radius = get('--radius');
const spacing = get('--spacing');
if (radius && !/^\d+(\.\d+)?(rem|px)$/.test(radius)) {
	console.error('--radius must look like 0.75rem');
	process.exit(1);
}
if (spacing && !/^\d+(\.\d+)?(rem|px)$/.test(spacing)) {
	console.error('--spacing must look like 0.24rem');
	process.exit(1);
}
if (radius) css = css.replace(/--radius: [^;]+;/, `--radius: ${radius};`);
if (spacing) css = css.replace(/--identity-spacing: [^;]+;/, `--identity-spacing: ${spacing};`);

mkdirSync(path.join(root, 'src/lib/theme/presets'), { recursive: true });
for (const name of Object.keys(PRESETS)) {
	writeFileSync(path.join(root, `src/lib/theme/presets/${name}.css`), renderPresetCss(name));
}
writeFileSync(path.join(root, 'src/identity.css'), css);
console.log(
	`Identity applied: ${preset}${radius ? ` radius=${radius}` : ''}${spacing ? ` spacing=${spacing}` : ''} -> src/identity.css`
);
