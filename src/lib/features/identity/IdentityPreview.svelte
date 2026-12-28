<script lang="ts">
	// Identity preview (admin-like): switch presets / hue / font / spacing /
	// radius / shadow and see real components change. Tokens are scoped to
	// the preview box only — applying for real is `pnpm run identity`.
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Button from '$lib/components/ui/button/button.svelte';
	import Badge from '$lib/components/ui/badge/badge.svelte';
	import Card from '$lib/components/ui/card/card.svelte';
	import Input from '$lib/components/ui/input/input.svelte';
	import Label from '$lib/components/ui/label/label.svelte';
	import Switch from '$lib/components/ui/switch/switch.svelte';
	import Alert from '$lib/components/ui/alert/alert.svelte';
	import sahl from '$lib/theme/presets/sahl.css?raw';
	import layl from '$lib/theme/presets/layl.css?raw';
	import ward from '$lib/theme/presets/ward.css?raw';
	import raml from '$lib/theme/presets/raml.css?raw';
	import bahr from '$lib/theme/presets/bahr.css?raw';
	import zaytun from '$lib/theme/presets/zaytun.css?raw';
	import banafsaj from '$lib/theme/presets/banafsaj.css?raw';
	import hajar from '$lib/theme/presets/hajar.css?raw';

	const PRESETS: Record<string, { label: () => string; css: string; hue: number }> = {
		sahl: { label: () => m.identity_preset_sahl(), css: sahl, hue: 175 },
		layl: { label: () => m.identity_preset_layl(), css: layl, hue: 265 },
		ward: { label: () => m.identity_preset_ward(), css: ward, hue: 10 },
		raml: { label: () => m.identity_preset_raml(), css: raml, hue: 55 },
		bahr: { label: () => m.identity_preset_bahr(), css: bahr, hue: 230 },
		zaytun: { label: () => m.identity_preset_zaytun(), css: zaytun, hue: 125 },
		banafsaj: { label: () => m.identity_preset_banafsaj(), css: banafsaj, hue: 300 },
		hajar: { label: () => m.identity_preset_hajar(), css: hajar, hue: 240 }
	};
	const FONTS: Record<string, { sans: string; display: string }> = {
		cairo: { sans: "'Cairo', 'Instrument Sans', system-ui, sans-serif", display: "'Cairo', 'Instrument Sans', sans-serif" },
		instrument: { sans: "'Instrument Sans', 'Cairo', system-ui, sans-serif", display: "'Cairo', 'Instrument Sans', sans-serif" }
	};
	const SHADOWS: Record<string, string> = {
		soft: '0 8px 30px -12px rgb(0 0 0 / 0.18)', // ui-quality-allow: shadow preset data
		flat: '0 1px 2px rgb(0 0 0 / 0.06)', // ui-quality-allow: shadow preset data
		lifted: '0 16px 40px -16px rgb(0 0 0 / 0.28)' // ui-quality-allow: shadow preset data
	};

	let preset = $state('sahl');
	let dark = $state(false);
	let hue = $state(175);
	let radius = $state(0.625);
	let spacing = $state(0.25);
	let font = $state('cairo');
	let shadow = $state('soft');
	let copied = $state(false);

	function parseBlock(css: string, selector: string): Record<string, string> {
		const start = css.indexOf(`${selector} {`);
		if (start < 0) return {};
		const body = css.slice(start, css.indexOf('\n}', start));
		const out: Record<string, string> = {};
		for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
		return out;
	}

	function pick(name: string) {
		preset = name;
		hue = PRESETS[name].hue;
		const tokens = parseBlock(PRESETS[name].css, ':root');
		radius = parseFloat(tokens['--radius'] ?? '1');
		spacing = parseFloat(tokens['--identity-spacing'] ?? '0.25');
	}

	const style = $derived.by(() => {
		const base = parseBlock(PRESETS[preset].css, ':root');
		const darkTokens = dark ? parseBlock(PRESETS[preset].css, '.dark') : {};
		const tokens = { ...base, ...darkTokens };
		// Hue override: re-hue brand tokens, keep lightness (contrast-safe).
		for (const k of ['--primary', '--ring', '--sidebar-primary', '--sidebar-ring', '--chart-1']) {
			if (tokens[k]) tokens[k] = tokens[k].replace(/oklch\(([\d.]+) ([\d.]+) [\d.]+\)/, `oklch($1 $2 ${hue})`); // ui-quality-allow: re-hue identity tokens
		}
		tokens['--radius'] = `${radius}rem`;
		tokens['--identity-spacing'] = `${spacing}rem`;
		tokens['--identity-font-sans'] = FONTS[font].sans;
		tokens['--identity-font-display'] = FONTS[font].display;
		tokens['--identity-shadow-soft'] = SHADOWS[shadow];
		const parts: string[] = [];
		for (const [k, v] of Object.entries(tokens)) {
			parts.push(`${k}: ${v}`);
			// Tailwind color utilities read --color-* resolved at :root,
			// so mirror every color token into its --color-* twin.
			if (!k.startsWith('--identity') && k !== '--radius') parts.push(`--color-${k.slice(2)}: ${v}`);
		}
		parts.push(`--spacing: ${spacing}rem`);
		parts.push(`--font-sans: ${FONTS[font].sans}`);
		parts.push(`--font-display: ${FONTS[font].display}`);
		parts.push(`--shadow-soft: ${SHADOWS[shadow]}`);
		// One radius scale from --radius (DEFAULT): sm-4 / md+2 / lg+6 / xl+14.
		parts.push(`--radius-sm: max(0px, calc(${radius}rem - 4px))`);
		parts.push(`--radius-md: calc(${radius}rem + 2px)`);
		parts.push(`--radius-lg: calc(${radius}rem + 6px)`);
		parts.push(`--radius-xl: calc(${radius}rem + 14px)`);
		parts.push(`--radius-2xl: calc(${radius}rem + 14px)`);
		parts.push(`--radius-3xl: calc(${radius}rem + 14px)`);
		return parts.join('; ');
	});

	const locale = getLocale() === 'ar' ? 'ar-EG' : 'en-EG';
	const fmtNum = (n: number) => new Intl.NumberFormat(locale).format(n);
	const fmtMoney = (n: number) =>
		new Intl.NumberFormat(locale, { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 }).format(n);

	const command = $derived(
		`pnpm run identity -- --preset ${preset} --radius ${radius}rem --spacing ${spacing}rem`
	);

	async function copyCommand() {
		await navigator.clipboard.writeText(command);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="grid gap-6 lg:grid-cols-[300px_1fr]">
	<aside class="space-y-5 rounded-xl border border-border bg-card p-5 text-card-foreground">
		<div>
			<h2 class="font-display text-lg font-bold">{m.identity_title()}</h2>
			<p class="text-sm text-muted-foreground">{m.identity_intro()}</p>
		</div>
		<div class="space-y-2">
			<Label>{m.identity_preset()}</Label>
			<div class="flex flex-wrap gap-2">
				{#each Object.entries(PRESETS) as [name, p] (name)}
					<Button size="sm" variant={preset === name ? 'default' : 'outline'} onclick={() => pick(name)}>{p.label()}</Button>
				{/each}
			</div>
		</div>
		<div class="space-y-2">
			<Label for="hue">{m.identity_hue({ value: hue })}</Label>
			<input id="hue" type="range" min="0" max="360" bind:value={hue} class="w-full accent-primary" />
		</div>
		<div class="space-y-2">
			<Label for="radius">{m.identity_radius({ value: radius })}</Label>
			<input id="radius" type="range" min="0" max="1.5" step="0.125" bind:value={radius} class="w-full accent-primary" />
		</div>
		<div class="space-y-2">
			<Label for="spacing">{m.identity_spacing({ value: spacing })}</Label>
			<input id="spacing" type="range" min="0.22" max="0.25" step="0.01" bind:value={spacing} class="w-full accent-primary" />
		</div>
		<div class="space-y-2">
			<Label for="font">{m.identity_fonts()}</Label>
			<select id="font" bind:value={font} class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
				<option value="cairo">{m.identity_font_cairo()}</option>
				<option value="instrument">{m.identity_font_instrument()}</option>
			</select>
		</div>
		<div class="space-y-2">
			<Label for="shadow">{m.identity_shadows()}</Label>
			<select id="shadow" bind:value={shadow} class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
				<option value="soft">{m.identity_shadow_soft()}</option>
				<option value="flat">{m.identity_shadow_flat()}</option>
				<option value="lifted">{m.identity_shadow_lifted()}</option>
			</select>
		</div>
		<label class="flex items-center justify-between gap-3 text-sm">
			{m.identity_dark()}
			<Switch bind:checked={dark} label={m.identity_dark()} />
		</label>
		<div class="space-y-2 border-t border-border pt-4">
			<code dir="ltr" class="block rounded-md bg-muted p-3 text-start type-label-md break-all">{command}</code>
			<Button size="sm" variant="secondary" onclick={copyCommand}>{copied ? m.identity_copied() : m.identity_copy_command()}</Button>
		</div>
	</aside>

	<section
		{style}
		class="min-w-0 space-y-6 rounded-xl border border-border bg-background p-5 font-sans text-foreground sm:p-8"
		aria-label={m.identity_preview_label()}
	>
		<header class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<h1 class="font-display type-display-md">{m.identity_demo_title()}</h1>
				<p class="text-muted-foreground">{m.identity_demo_subtitle()}</p>
			</div>
			<Badge>{m.identity_demo_confirmed()}</Badge>
		</header>

		<div class="flex flex-wrap gap-3">
			<Button>{m.identity_demo_book()}</Button>
			<Button variant="secondary">{m.identity_demo_secondary()}</Button>
			<Button variant="outline">EN / عربي</Button>
			<Button variant="gold">VIP</Button>
			<Button variant="destructive">{m.identity_demo_delete()}</Button>
		</div>

		<div class="grid gap-4 sm:grid-cols-3">
			{#each [[m.identity_demo_bookings(), fmtNum(128)], [m.identity_demo_revenue(), fmtMoney(4250)], [m.identity_demo_new_customers(), fmtNum(36)]] as [label, value] (label)}
				<Card class="p-5 shadow-soft">
					<p class="text-sm text-muted-foreground">{label}</p>
					<p class="font-display text-2xl font-bold">{value}</p>
				</Card>
			{/each}
		</div>

		<Card class="space-y-4 p-5 shadow-soft">
			<div class="space-y-2">
				<Label for="preview-email">{m.email()}</Label>
				<Input id="preview-email" type="email" placeholder="name@example.com" />
			</div>
			<label class="flex items-center justify-between gap-3 text-sm">
				{m.identity_demo_notifications()}
				<Switch checked label={m.identity_demo_notifications()} />
			</label>
		</Card>

		<Alert variant="success" title={m.identity_demo_saved_title()}>
			<p>{m.identity_demo_saved_body()}</p>
		</Alert>

		<div class="overflow-x-auto rounded-lg border border-border">
			<table class="w-full text-sm">
				<thead class="bg-muted text-muted-foreground">
					<tr><th class="p-3 text-start">{m.identity_demo_client()}</th><th class="p-3 text-start">{m.identity_demo_service()}</th><th class="p-3 text-start">{m.identity_demo_status()}</th></tr>
				</thead>
				<tbody>
					<tr class="border-t border-border"><td class="p-3">{m.identity_demo_client1()}</td><td class="p-3">{m.identity_demo_service1()}</td><td class="p-3"><Badge>{m.identity_demo_confirmed()}</Badge></td></tr>
					<tr class="border-t border-border"><td class="p-3">{m.identity_demo_client2()}</td><td class="p-3">{m.identity_demo_service2()}</td><td class="p-3"><Badge variant="secondary">{m.identity_demo_pending()}</Badge></td></tr>
				</tbody>
			</table>
		</div>
	</section>
</div>
