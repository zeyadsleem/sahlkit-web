<script lang="ts">
	// Identity preview (admin-like): switch presets / hue / font / spacing /
	// radius / shadow and see real components change. Tokens are scoped to
	// the preview box only — applying for real is `pnpm run identity`.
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

	const PRESETS: Record<string, { label: string; css: string; hue: number }> = {
		sahl: { label: 'سهل · teal', css: sahl, hue: 175 },
		layl: { label: 'ليل · indigo', css: layl, hue: 265 },
		ward: { label: 'ورد · rose', css: ward, hue: 10 },
		raml: { label: 'رمل · amber', css: raml, hue: 55 },
		bahr: { label: 'بحر · blue', css: bahr, hue: 230 },
		zaytun: { label: 'زيتون · olive', css: zaytun, hue: 125 },
		banafsaj: { label: 'بنفسج · violet', css: banafsaj, hue: 300 },
		hajar: { label: 'حجر · slate', css: hajar, hue: 240 }
	};
	const FONTS: Record<string, { sans: string; display: string }> = {
		cairo: { sans: "'Tajawal', system-ui, sans-serif", display: "'Cairo Variable', 'Tajawal', sans-serif" },
		tajawal: { sans: "'Tajawal', system-ui, sans-serif", display: "'Tajawal', system-ui, sans-serif" },
		inter: { sans: "'Inter Variable', 'Tajawal', system-ui, sans-serif", display: "'Cairo Variable', 'Tajawal', sans-serif" }
	};
	const SHADOWS: Record<string, string> = {
		soft: '0 8px 30px -12px rgb(0 0 0 / 0.18)',
		flat: '0 1px 2px rgb(0 0 0 / 0.06)',
		lifted: '0 16px 40px -16px rgb(0 0 0 / 0.28)'
	};

	let preset = $state('sahl');
	let dark = $state(false);
	let hue = $state(175);
	let radius = $state(1);
	let spacing = $state(0.25);
	let font = $state('inter');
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
			if (tokens[k]) tokens[k] = tokens[k].replace(/oklch\(([\d.]+) ([\d.]+) [\d.]+\)/, `oklch($1 $2 ${hue})`);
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
		parts.push(`--radius-lg: ${radius}rem`);
		parts.push(`--radius-md: max(0px, calc(${radius}rem - 2px))`);
		parts.push(`--radius-sm: max(0px, calc(${radius}rem - 4px))`);
		parts.push(`--radius-xl: calc(${radius}rem + 4px)`);
		parts.push(`--radius-2xl: calc(${radius}rem + 8px)`);
		return parts.join('; ');
	});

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
			<h2 class="font-display text-lg font-bold">هوية المشروع</h2>
			<p class="text-sm text-muted-foreground">بدّل وشوف الفرق على مكونات حقيقية. المعاينة بس — التطبيق الفعلي بالأمر تحت.</p>
		</div>
		<div class="space-y-2">
			<Label>Preset</Label>
			<div class="flex flex-wrap gap-2">
				{#each Object.entries(PRESETS) as [name, p] (name)}
					<Button size="sm" variant={preset === name ? 'default' : 'outline'} onclick={() => pick(name)}>{p.label}</Button>
				{/each}
			</div>
		</div>
		<div class="space-y-2">
			<Label for="hue">لون الهوية (hue) — {hue}°</Label>
			<input id="hue" type="range" min="0" max="360" bind:value={hue} class="w-full accent-primary" />
		</div>
		<div class="space-y-2">
			<Label for="radius">انحناء الزوايا — {radius}rem</Label>
			<input id="radius" type="range" min="0" max="1.5" step="0.125" bind:value={radius} class="w-full accent-primary" />
		</div>
		<div class="space-y-2">
			<Label for="spacing">التباعد / الكثافة — {spacing}rem</Label>
			<input id="spacing" type="range" min="0.22" max="0.25" step="0.01" bind:value={spacing} class="w-full accent-primary" />
		</div>
		<div class="space-y-2">
			<Label for="font">الخطوط</Label>
			<select id="font" bind:value={font} class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
				<option value="cairo">Cairo للعناوين + Tajawal للنص</option>
				<option value="tajawal">Tajawal للكل</option>
				<option value="inter">Inter + Tajawal عربي</option>
			</select>
		</div>
		<div class="space-y-2">
			<Label for="shadow">الظلال</Label>
			<select id="shadow" bind:value={shadow} class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
				<option value="soft">ناعمة</option>
				<option value="flat">مسطحة</option>
				<option value="lifted">بارزة</option>
			</select>
		</div>
		<label class="flex items-center justify-between gap-3 text-sm">
			الوضع الداكن
			<Switch bind:checked={dark} label="الوضع الداكن" />
		</label>
		<div class="space-y-2 border-t border-border pt-4">
			<code dir="ltr" class="block rounded-md bg-muted p-3 text-start text-xs break-all">{command}</code>
			<Button size="sm" variant="secondary" onclick={copyCommand}>{copied ? 'اتنسخ ✓' : 'انسخ أمر التطبيق'}</Button>
		</div>
	</aside>

	<section
		{style}
		class="min-w-0 space-y-6 rounded-xl border border-border bg-background p-5 font-sans text-foreground sm:p-8"
		aria-label="معاينة الهوية"
	>
		<header class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<h1 class="font-display text-3xl font-extrabold">لوحة تحكم مشروعك</h1>
				<p class="text-muted-foreground">نفس المكونات، هوية مختلفة لكل مشروع.</p>
			</div>
			<Badge>مؤكد</Badge>
		</header>

		<div class="flex flex-wrap gap-3">
			<Button>احجز الآن</Button>
			<Button variant="secondary">ثانوي</Button>
			<Button variant="outline">EN / عربي</Button>
			<Button variant="gold">VIP</Button>
			<Button variant="destructive">حذف</Button>
		</div>

		<div class="grid gap-4 sm:grid-cols-3">
			{#each [['حجوزات اليوم', '128'], ['الإيراد', '4,250 ج'], ['عملاء جدد', '36']] as [label, value] (label)}
				<Card class="p-5 shadow-soft">
					<p class="text-sm text-muted-foreground">{label}</p>
					<p class="font-display text-2xl font-bold">{value}</p>
				</Card>
			{/each}
		</div>

		<Card class="space-y-4 p-5 shadow-soft">
			<div class="space-y-2">
				<Label for="preview-email">البريد الإلكتروني</Label>
				<Input id="preview-email" type="email" placeholder="name@example.com" />
			</div>
			<label class="flex items-center justify-between gap-3 text-sm">
				تفعيل الإشعارات
				<Switch checked label="تفعيل الإشعارات" />
			</label>
		</Card>

		<Alert variant="success" title="تم الحفظ">
			<p>الهوية دي عدت بوابة التباين AA في الفاتح والداكن.</p>
		</Alert>

		<div class="overflow-x-auto rounded-lg border border-border">
			<table class="w-full text-sm">
				<thead class="bg-muted text-muted-foreground">
					<tr><th class="p-3 text-start">العميل</th><th class="p-3 text-start">الخدمة</th><th class="p-3 text-start">الحالة</th></tr>
				</thead>
				<tbody>
					<tr class="border-t border-border"><td class="p-3">أحمد سامي</td><td class="p-3">قص شعر</td><td class="p-3"><Badge>مؤكد</Badge></td></tr>
					<tr class="border-t border-border"><td class="p-3">منى علي</td><td class="p-3">استشارة</td><td class="p-3"><Badge variant="secondary">قيد الانتظار</Badge></td></tr>
				</tbody>
			</table>
		</div>
	</section>
</div>
