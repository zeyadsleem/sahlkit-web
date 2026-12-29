/**
 * Engine-not-look gate (Zeyad, 2026-12-28 restructure): the template
 * keeps only components actually used by its own screens, Storybook is
 * a verification harness for those, and design authority lives in each
 * project's Stitch DESIGN.md. This suite guards the floors that remain:
 * local fonts (no Google Fonts), semantic tokens, manifest == disk,
 * and no imposed catalog/identity creeping back.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const uiDirs = readdirSync(join(root, 'src/lib/components/ui'), { withFileTypes: true })
	.filter((d) => d.isDirectory())
	.map((d) => d.name)
	.sort();

describe('template is an engine, not a look', () => {
	it('keeps only actually-used ui components, each with an Arabic story', () => {
		// No arbitrary cap: every kept component must be imported by a real
		// route/feature (or another ui wrapper, e.g. Alert -> Button).
		const appSrc = ['src/routes', 'src/lib/features', 'src/lib/components']
			.flatMap((dir) => {
				const walk = (d: string): string[] =>
					readdirSync(join(root, d), { withFileTypes: true }).flatMap((e) =>
						e.isDirectory()
							? walk(join(d, e.name))
							: e.name.endsWith('.svelte') && !e.name.includes('.stories.')
								? [readFileSync(join(root, d, e.name), 'utf8')]
								: []
					);
				return walk(dir);
			})
			.join('\n');
		for (const name of uiDirs)
			expect(appSrc, `${name} must be imported outside its own folder`).toMatch(
				new RegExp(`components/ui/${name}/|from '\\.\\./${name}/`)
			);
		for (const name of uiDirs)
			expect(
				existsSync(join(root, `src/lib/components/ui/${name}/${name}.stories.svelte`)),
				name
			).toBe(true);
		expect(existsSync(join(root, 'src/lib/components/patterns'))).toBe(false);
	});

	it('manifest matches the components on disk exactly', () => {
		const manifest = JSON.parse(read('docs/components-manifest.json'));
		expect(manifest.components.map((c: { name: string }) => c.name).sort()).toEqual(uiDirs);
	});

	it('fonts are local Fontsource, never Google Fonts (family is per project)', () => {
		const layout = read('src/routes/+layout.svelte');
		expect(layout).toContain('@fontsource/');
		expect(layout).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
	});

	it('semantic tokens exist in identity; kept ui uses tokens, not raw palette', () => {
		const identity = read('src/identity.css');
		for (const t of ['--background:', '--foreground:', '--primary:', '--border:', '--ring:'])
			expect(identity, t).toContain(t);
		for (const dir of uiDirs)
			for (const file of readdirSync(join(root, 'src/lib/components/ui', dir)))
				if (/\.(svelte|ts)$/.test(file) && !file.includes('.stories.')) {
					const src = readFileSync(join(root, 'src/lib/components/ui', dir, file), 'utf8');
					expect(src, `${dir}/${file}`).not.toMatch(/\b(amber|emerald)-\d/);
				}
	});

	it('root DESIGN.md is neutral guidance; the Stitch export is a labeled example', () => {
		const design = read('DESIGN.md');
		expect(design).toContain('stitch-translate');
		expect(design).not.toContain('Mawid — موعد Design System');
		expect(existsSync(join(root, 'docs/design/stitch-export/DESIGN.md'))).toBe(true);
	});

	it('landing numbers match manifest + story count', () => {
		const landing = read('src/routes/+page.svelte');
		if (!landing.includes('stat_stories')) return;
		expect(landing).toContain('componentManifest.length');
		let stories = 0;
		const walk = (dir: string) => {
			for (const e of readdirSync(dir, { withFileTypes: true })) {
				const fp = join(dir, e.name);
				if (e.isDirectory()) walk(fp);
				else if (e.name.endsWith('.stories.svelte'))
					stories += (readFileSync(fp, 'utf8').match(/<Story name=/g) ?? []).length;
			}
		};
		walk(join(root, 'src'));
		expect(landing).toContain(`dir="ltr">${stories}</dd>`);
	});
});
