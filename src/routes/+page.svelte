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

<section class="py-10 text-center sm:py-16">
	<Badge variant="secondary" class="max-w-full whitespace-normal text-center">SvelteKit · Hono/oRPC · Better Auth · Cloudflare D1</Badge>
	<h1 class="mx-auto mt-5 max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl">
		{m.app_name()}
	</h1>
	<p class="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
		{m.tagline()}
	</p>
	<div class="mt-8 flex flex-wrap justify-center gap-3">
		<Button href="/signup" size="lg">{m.cta_start()} <ArrowLeft class="ltr:-scale-x-100" /></Button>
		<Button href="/admin" variant="outline" size="lg">{m.cta_admin()}</Button>
		<Button href="/examples" variant="outline" size="lg">{m.examples_title()}</Button>
	</div>
</section>

<section>
	<h2 class="text-2xl font-bold">{m.features_title()}</h2>
	<div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
		{#each features as f (f.text())}
			<Card class="p-5">
				<f.icon class="size-7 text-primary" />
				<p class="mt-3 font-medium leading-relaxed">{f.text()}</p>
			</Card>
		{/each}
	</div>
</section>
