// @ts-nocheck — plain Node module, checked by tests/identity.test.ts
// Identity presets — single source for per-project look (like shadcn create,
// but Arabic/RTL-first). Each preset = brand hue + fonts + spacing/density +
// corner radius + shadow style. Tokens only: components never change, so a
// new project gets its own identity without breaking RTL or contrast.
// Every preset is contrast-gated (WCAG AA) in tests/identity.test.ts.

// Stitch type system (2026-12-27): Cairo 400/600/700/800 leads Arabic +
// bilingual UI; Instrument Sans is the English companion. No other families.
const FONTS = {
	cairo: {
		sans: "'Cairo', 'Instrument Sans', system-ui, sans-serif",
		display: "'Cairo', 'Instrument Sans', system-ui, sans-serif"
	},
	instrument: {
		sans: "'Instrument Sans', 'Cairo', system-ui, sans-serif",
		display: "'Cairo', 'Instrument Sans', system-ui, sans-serif"
	}
};

// hue: brand hue (oklch). accentHue: secondary/chart accent.
// radius: corner radius. spacing: Tailwind base unit (density).
// shadow: soft | flat | lifted.
export const PRESETS = {
	sahl: {
		label: 'Sahl (teal, default)',
		hue: 175,
		accentHue: 85,
		font: 'cairo',
		radius: '0.625rem',
		spacing: '0.25rem',
		shadow: 'soft'
	},
	layl: {
		label: 'Layl (indigo night)',
		hue: 265,
		accentHue: 200,
		font: 'cairo',
		radius: '0.625rem',
		spacing: '0.25rem',
		shadow: 'lifted'
	},
	ward: {
		label: 'Ward (rose)',
		hue: 10,
		accentHue: 45,
		font: 'instrument',
		radius: '1.25rem',
		spacing: '0.25rem',
		shadow: 'soft'
	},
	raml: {
		label: 'Raml (amber sand)',
		hue: 55,
		accentHue: 160,
		font: 'cairo',
		radius: '0.5rem',
		spacing: '0.25rem',
		shadow: 'flat'
	},
	bahr: {
		label: 'Bahr (deep blue)',
		hue: 230,
		accentHue: 175,
		font: 'instrument',
		radius: '0.375rem',
		spacing: '0.23rem',
		shadow: 'flat'
	},
	zaytun: {
		label: 'Zaytun (olive)',
		hue: 125,
		accentHue: 70,
		font: 'instrument',
		radius: '0.875rem',
		spacing: '0.25rem',
		shadow: 'soft'
	},
	banafsaj: {
		label: 'Banafsaj (violet)',
		hue: 300,
		accentHue: 340,
		font: 'cairo',
		radius: '1.125rem',
		spacing: '0.24rem',
		shadow: 'lifted'
	},
	hajar: {
		label: 'Hajar (slate, compact)',
		hue: 240,
		accentHue: 175,
		font: 'instrument',
		radius: '0.25rem',
		spacing: '0.22rem',
		shadow: 'flat',
		chroma: 0.03
	}
};

const SHADOWS = {
	soft: { light: '0 8px 30px -12px rgb(0 0 0 / 0.18)', dark: '0 8px 30px -12px rgb(0 0 0 / 0.55)' },
	flat: { light: '0 1px 2px rgb(0 0 0 / 0.06)', dark: '0 1px 2px rgb(0 0 0 / 0.4)' },
	lifted: {
		light: '0 16px 40px -16px rgb(0 0 0 / 0.28)',
		dark: '0 16px 40px -16px rgb(0 0 0 / 0.7)'
	}
};

const o = (l, c, h) => `oklch(${l} ${c} ${h})`;

export function presetTokens(p) {
	const h = p.hue;
	const a = p.accentHue;
	const c = p.chroma ?? 0.11;
	const light = {
		'--radius': p.radius,
		'--identity-spacing': p.spacing,
		'--identity-font-sans': FONTS[p.font].sans,
		'--identity-font-display': FONTS[p.font].display,
		'--identity-shadow-soft': SHADOWS[p.shadow].light,
		'--background': o(0.975, 0.012, 95),
		'--foreground': o(0.24, 0.03, h),
		'--card': o(1, 0.004, 95),
		'--card-foreground': o(0.24, 0.03, h),
		'--popover': o(1, 0.004, 95),
		'--popover-foreground': o(0.24, 0.03, h),
		'--primary': o(0.38, c, h),
		'--primary-foreground': o(0.99, 0.01, 95),
		'--secondary': o(0.93, 0.03, h),
		'--secondary-foreground': o(0.32, 0.06, h),
		'--muted': o(0.94, 0.015, 95),
		'--muted-foreground': o(0.45, 0.03, h),
		'--accent': o(0.92, 0.04, h),
		'--accent-foreground': o(0.32, 0.06, h),
		'--destructive': o(0.55, 0.2, 25),
		'--border': o(0.89, 0.02, h),
		'--input': o(0.86, 0.02, h),
		'--ring': o(0.55, c, h),
		'--gold': o(0.78, 0.13, a),
		'--brand': 'var(--primary)',
		'--brand-foreground': 'var(--primary-foreground)',
		'--gold-foreground': '#281900',
		'--destructive-foreground': '#ffffff',
		'--success': '#0f7b55',
		'--success-foreground': '#ffffff',
		'--warning': '#b45309',
		'--warning-foreground': '#ffffff',
		'--info': '#0e7490',
		'--info-foreground': '#ffffff',
		'--whatsapp': '#15803d',
		'--whatsapp-foreground': '#ffffff',
		'--sidebar': o(0.96, 0.015, h),
		'--sidebar-foreground': o(0.24, 0.03, h),
		'--sidebar-primary': o(0.45, c, h),
		'--sidebar-primary-foreground': o(0.99, 0.01, 95),
		'--sidebar-accent': o(0.92, 0.04, h),
		'--sidebar-accent-foreground': o(0.32, 0.06, h),
		'--sidebar-border': o(0.89, 0.02, h),
		'--sidebar-ring': o(0.55, c, h),
		'--chart-1': o(0.45, c, h),
		'--chart-2': o(0.7, 0.13, a),
		'--chart-3': o(0.6, 0.12, (h + 45) % 360),
		'--chart-4': o(0.65, 0.15, 25),
		'--chart-5': o(0.55, 0.1, (h + 125) % 360)
	};
	const dark = {
		'--identity-shadow-soft': SHADOWS[p.shadow].dark,
		'--background': o(0.17, 0.025, h),
		'--foreground': o(0.93, 0.015, 95),
		'--card': o(0.21, 0.03, h),
		'--card-foreground': o(0.93, 0.015, 95),
		'--popover': o(0.21, 0.03, h),
		'--popover-foreground': o(0.93, 0.015, 95),
		'--primary': o(0.72, c, h),
		'--primary-foreground': o(0.16, 0.03, h),
		'--secondary': o(0.27, 0.04, h),
		'--secondary-foreground': o(0.88, 0.03, h),
		'--muted': o(0.25, 0.03, h),
		'--muted-foreground': o(0.78, 0.025, h),
		'--accent': o(0.3, 0.05, h),
		'--accent-foreground': o(0.9, 0.03, h),
		'--destructive': o(0.65, 0.19, 25),
		'--border': o(0.32, 0.035, h),
		'--input': o(0.36, 0.035, h),
		'--ring': o(0.72, c, h),
		'--gold': o(0.8, 0.13, a),
		'--brand': 'var(--primary)',
		'--brand-foreground': 'var(--primary-foreground)',
		'--gold-foreground': '#281900',
		'--destructive-foreground': '#410002',
		'--success': '#4ade80',
		'--success-foreground': '#052e16',
		'--warning': '#fbbf24',
		'--warning-foreground': '#451a03',
		'--info': '#38bdf8',
		'--info-foreground': '#082f49',
		'--whatsapp': '#22c55e',
		'--whatsapp-foreground': '#052e16',
		'--sidebar': o(0.19, 0.03, h),
		'--sidebar-foreground': o(0.93, 0.015, 95),
		'--sidebar-primary': o(0.72, c, h),
		'--sidebar-primary-foreground': o(0.16, 0.03, h),
		'--sidebar-accent': o(0.3, 0.05, h),
		'--sidebar-accent-foreground': o(0.9, 0.03, h),
		'--sidebar-border': o(0.32, 0.035, h),
		'--sidebar-ring': o(0.72, c, h),
		'--chart-1': o(0.72, c, h),
		'--chart-2': o(0.8, 0.13, a),
		'--chart-3': o(0.7, 0.1, (h + 45) % 360),
		'--chart-4': o(0.7, 0.14, 25),
		'--chart-5': o(0.68, 0.09, (h + 125) % 360)
	};
	return { light, dark };
}

export function renderPresetCss(name) {
	const p = PRESETS[name];
	if (!p)
		throw new Error(`Unknown identity preset "${name}". Known: ${Object.keys(PRESETS).join(', ')}`);
	const { light, dark } = presetTokens(p);
	const block = (sel, tokens) =>
		`${sel} {\n${Object.entries(tokens)
			.map(([k, v]) => `\t${k}: ${v};`)
			.join('\n')}\n}`;
	return `/* Identity preset: ${name} — ${p.label}. Generated by scripts/identity-presets.mjs.
   Edit tokens here for this project only; components read tokens, never raw colors.
   Regenerate/switch: pnpm run identity -- --preset <name> (see docs/identity.md). */
${block(':root', light)}
${block('.dark', dark)}
`;
}

// --- WCAG contrast over oklch tokens ---
export function oklchToLinearSrgb(l, c, hDeg) {
	const h = (hDeg * Math.PI) / 180;
	const a = c * Math.cos(h);
	const b = c * Math.sin(h);
	const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
	const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
	const s_ = l - 0.0894841775 * a - 1.291485548 * b;
	const L = l_ ** 3,
		M = m_ ** 3,
		S = s_ ** 3;
	return [
		4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
		-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
		-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S
	].map((v) => Math.min(1, Math.max(0, v)));
}

export function contrastRatio(fg, bg) {
	const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
	const parse = (s) => {
		const m = s.match(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/);
		if (!m) throw new Error(`Not an oklch token: ${s}`);
		return oklchToLinearSrgb(+m[1], +m[2], +m[3]);
	};
	const [hi, lo] = [lum(parse(fg)), lum(parse(bg))].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

export const CONTRAST_PAIRS = [
	['--foreground', '--background'],
	['--card-foreground', '--card'],
	['--popover-foreground', '--popover'],
	['--primary-foreground', '--primary'],
	['--secondary-foreground', '--secondary'],
	['--muted-foreground', '--background'],
	['--accent-foreground', '--accent'],
	['--sidebar-foreground', '--sidebar'],
	['--sidebar-primary-foreground', '--sidebar-primary']
];

export function checkPreset(name, min = 4.5) {
	const { light, dark } = presetTokens(PRESETS[name]);
	const failures = [];
	for (const [mode, tokens] of [
		['light', light],
		['dark', dark]
	]) {
		for (const [fg, bg] of CONTRAST_PAIRS) {
			const ratio = contrastRatio(tokens[fg], tokens[bg]);
			if (ratio < min)
				failures.push(`${name}/${mode}: ${fg} on ${bg} = ${ratio.toFixed(2)} < ${min}`);
		}
	}
	return failures;
}
