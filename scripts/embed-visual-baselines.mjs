import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'e2e/visual.spec.ts-snapshots');
const files = Object.create(null);
for (const f of readdirSync(dir).sort()) files[f] = readFileSync(join(dir, f)).toString('base64');
const target = join(root, 'scripts/generate-visual-baselines.mjs');
const src = readFileSync(target, 'utf8');
writeFileSync(
	target,
	src.replace(/const files = \{.*\};/s, `const files = ${JSON.stringify(files)};`)
);
console.log(`embedded ${Object.keys(files).length} baselines`);
