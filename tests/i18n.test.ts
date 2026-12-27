import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
// @ts-ignore plain .mjs module, no types
import { checkI18n, checkMessages, scanSource } from '../scripts/check-i18n.mjs';

const root = path.resolve(__dirname, '..');

describe('i18n gate (docs/i18n.md)', () => {
	it('ar/en keys match and no hardcoded copy in routes+features', () => {
		const { failures, keyCount, files } = checkI18n(root);
		expect(failures).toEqual([]);
		expect(keyCount).toBeGreaterThanOrEqual(255);
		expect(files).toBeGreaterThan(0);
	});

	it('catches key mismatch, empty values and placeholder drift', () => {
		expect(checkMessages({ a: 'مرحبا {name}' }, { a: 'Hello' }).failures).toHaveLength(1);
		expect(checkMessages({ a: 'x', b: 'y' }, { a: 'x' }).failures).toHaveLength(1);
		expect(checkMessages({ a: '' }, { a: 'x' }).failures).toHaveLength(1);
		expect(checkMessages({ a: 'مرحبا {name}' }, { a: 'Hello {name}' }).failures).toEqual([]);
	});

	it('catches Mawid-style hardcoded Arabic and English visible copy', () => {
		const bad = [
			'<h1>احجز موعدك</h1>',
			'<p>Book your appointment</p>',
			'<button aria-label="Close dialog">x</button>',
			'<input placeholder="Your name" />',
			"<script>toast.success('Saved successfully')</script>"
		].join('\n');
		expect(scanSource('src/routes/probe/+page.svelte', bad, new Set())).toHaveLength(5);
	});

	it('passes Paraglide copy, the EN/عربي toggle and justified i18n-allow', () => {
		const good = [
			'<h1>{m.home()}</h1>',
			'<span>EN</span><span>عربي</span>',
			'<!-- i18n-allow: brand name, same in both locales -->',
			'<p>SahlKit</p>'
		].join('\n');
		expect(scanSource('src/routes/+layout.svelte', good, new Set(['home']))).toEqual([]);
	});

	it('catches m.<key>() calls with no message key', () => {
		expect(
			scanSource('src/routes/+page.svelte', '<p>{m.nope_missing()}</p>', new Set(['home']))
		).toHaveLength(1);
	});
});
