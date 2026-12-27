<script lang="ts">
	import { MetaTags } from 'svelte-meta-tags';
	import {
		ShieldCheck, Building2, Type, Repeat, LayoutDashboard, Wallet, ArrowLeft
	} from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { ResponsiveImage } from '#lib/components/ui/responsive-image/index.ts';
	import AssistantWidget from '#lib/features/assistant/AssistantWidget.svelte';
	// Snapshot-safe text asset (binary photos cannot ride text pushes).
	const heroImg = {
		sources: { svg: '/hero-workspace.svg 1200w' },
		img: { src: '/hero-workspace.svg', w: 1200, h: 900 }
	};
	import { BadgeCheck, LayoutDashboard as DashIcon } from '@lucide/svelte';

	const features = [
		{ icon: ShieldCheck, text: () => m.f_auth() },
		{ icon: Building2, text: () => m.f_tenant() },
		{ icon: Type, text: () => m.f_rtl() },
		{ icon: Repeat, text: () => m.f_concurrency() },
		{ icon: LayoutDashboard, text: () => m.f_admin() },
		{ icon: Wallet, text: () => m.f_free() }
	];
</script>

<MetaTags
	title={m.app_name()}
	description={m.tagline()}
	canonical="https://sahlkit-web.zeyadsleem1.workers.dev/"
	openGraph={{
		title: m.app_name(),
		description: m.tagline(),
		type: 'website',
		locale: getLocale() === 'ar' ? 'ar_EG' : 'en_US',
		url: 'https://sahlkit-web.zeyadsleem1.workers.dev/',
		siteName: 'SahlKit'
	}}
	twitter={{ cardType: 'summary', title: m.app_name(), description: m.tagline() }}
/>
<svelte:head>
	{@html `<script type="application/ld+json">${JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'SoftwareApplication',
		name: 'SahlKit',
		applicationCategory: 'DeveloperApplication',
		operatingSystem: 'Web',
		description: m.tagline(),
		url: 'https://sahlkit-web.zeyadsleem1.workers.dev/',
		offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
	})}<\/script>`}
</svelte:head>

<section class="mesh-bg relative -mx-4 overflow-hidden rounded-lg sm:-mx-6 lg:-mx-8">
	<div class="pattern-bg pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]" aria-hidden="true"></div>
	<div class="relative grid items-center gap-10 px-5 py-12 sm:px-10 sm:py-16 lg:grid-cols-2 lg:gap-14 lg:px-14 lg:py-20">
		<div class="animate-fade-up text-center lg:text-start">
			<Badge variant="secondary" class="max-w-full whitespace-normal">{m.hero_kicker()}</Badge>
			<h1 class="mt-6 text-[clamp(2.6rem,8vw,5.5rem)] leading-[1.15] font-extrabold text-balance">{m.hero_title_a()} <span class="text-gradient">{m.hero_title_b()}</span></h1>
			<p class="mx-auto mt-5 max-w-xl text-base leading-loose text-muted-foreground sm:text-lg lg:mx-0">{m.tagline()}</p>
			<div class="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
				<Button href="/signup" size="lg">{m.cta_start()} <ArrowLeft class="ltr:-scale-x-100" /></Button>
				<Button href="/examples" size="lg" variant="outline">{m.examples_title()}</Button>
			</div>
			<dl class="mt-10 grid grid-cols-3 gap-4 border-t pt-6 text-center lg:text-start">
				<div><dt class="sr-only">{m.stat_components()}</dt><dd class="font-display text-2xl font-extrabold sm:text-3xl" dir="ltr">66</dd><dd class="mt-1 text-xs text-muted-foreground sm:text-sm">{m.stat_components()}</dd></div>
				<div><dt class="sr-only">{m.stat_stories()}</dt><dd class="font-display text-2xl font-extrabold sm:text-3xl" dir="ltr">114</dd><dd class="mt-1 text-xs text-muted-foreground sm:text-sm">{m.stat_stories()}</dd></div>
				<div><dt class="sr-only">{m.stat_rtl()}</dt><dd class="font-display text-2xl font-extrabold sm:text-3xl">RTL</dd><dd class="mt-1 text-xs text-muted-foreground sm:text-sm">{m.stat_rtl()}</dd></div>
			</dl>
		</div>
		<div class="animate-fade-up relative" style="animation-delay:120ms">
			<div class="absolute inset-8 rounded-lg bg-gradient-to-br from-primary/30 to-amber-400/25 blur-2xl" aria-hidden="true"></div>
			<ResponsiveImage picture={heroImg} alt={m.hero_img_alt()} priority sizes="(min-width:1024px) 50vw, 100vw" class="relative aspect-[4/3] w-full rounded-lg object-cover shadow-lift ring-1 ring-primary/10" />
			<div class="glass absolute -bottom-4 start-4 flex items-center gap-3 rounded-2xl p-3.5 shadow-lift">
				<span class="flex size-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"><BadgeCheck class="size-5" /></span>
				<span class="text-sm font-bold">{m.hero_card1()}</span>
			</div>
			<div class="glass absolute -top-4 end-4 hidden items-center gap-3 rounded-2xl p-3.5 shadow-lift sm:flex">
				<span class="brand-panel flex size-10 items-center justify-center rounded-full"><DashIcon class="size-5" /></span>
				<span class="text-sm font-bold">{m.hero_card2()}</span>
			</div>
		</div>
	</div>
</section>

<section class="grid items-center gap-8 py-14 sm:py-20 lg:grid-cols-[1fr_1.2fr]">
	<div class="text-center lg:text-start">
		<h2 class="text-3xl font-extrabold text-balance sm:text-4xl">{m.showcase_title()}</h2>
		<p class="mx-auto mt-4 max-w-xl leading-loose text-muted-foreground lg:mx-0">{m.showcase_body()}</p>
		<Button href="/admin" size="lg" variant="outline" class="mt-6">{m.cta_admin()}</Button>
	</div>
	<ResponsiveImage picture={heroImg} alt={m.hero_img_alt()} sizes="(min-width:1024px) 55vw, 100vw" class="aspect-[16/10] w-full rounded-lg object-cover shadow-lift" />
</section>

<section>
	<h2 class="text-2xl font-bold">{m.features_title()}</h2>
	<div class="mt-8 grid gap-5 pb-16 sm:grid-cols-2 lg:grid-cols-3">
		{#each features as f (f.text())}
			<Card class="p-7 transition duration-300 hover:-translate-y-1 hover:shadow-lift">
				<f.icon class="size-7 text-primary" />
				<p class="mt-3 font-medium leading-relaxed">{f.text()}</p>
			</Card>
		{/each}
	</div>
</section>

<AssistantWidget />
