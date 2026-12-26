<script lang="ts">
	import { MetaTags } from 'svelte-meta-tags';
	import { MessageCircle } from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tenant = $derived(data.tenant);
	const locale = getLocale();
</script>

<MetaTags title={tenant.name} description={tenant.name} />
<section class="space-y-6 py-10">
	<div class="rounded-2xl p-8 text-center text-white" style={`background:${tenant.brandColor}`}>
		<h1 class="text-4xl font-extrabold">{tenant.name}</h1>
		{#if tenant.whatsappLink}
			<Button href={tenant.whatsappLink} size="lg" variant="secondary" class="mt-6">
				<MessageCircle /> {m.public_book_whatsapp()}
			</Button>
		{/if}
	</div>
	{#if tenant.products.length}
		<h2 class="text-2xl font-bold">{m.public_products()}</h2>
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each tenant.products as product (product.nameAr)}
				<Card class="space-y-3 p-5">
					<h3 class="font-bold">{locale === 'ar' ? product.nameAr : product.nameEn || product.nameAr}</h3>
					<ul class="space-y-2 text-sm">
						{#each product.variants as v (v.weightGrams)}
							<li class="flex items-center justify-between gap-2">
								<Badge variant="secondary">{v.weightGrams}g</Badge>
								<span>{v.priceLabel}</span>
								<span class="text-muted-foreground">{v.inStock ? m.public_in_stock() : m.public_out_stock()}</span>
							</li>
						{/each}
					</ul>
				</Card>
			{/each}
		</div>
	{/if}
</section>
