<script lang="ts">
	import { createQuery, createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { toast } from 'svelte-sonner';
	import { CalendarCheck, Store, Wallet, Users, MessageCircle, Palette } from '@lucide/svelte';
	import { rpc } from '#lib/rpc-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const qc = useQueryClient();
	const invalidate = () => qc.invalidateQueries({ queryKey: ['examples'] });

	const bookingsQ = createQuery(() => ({
		queryKey: ['examples', 'bookings'],
		initialData: data.bookings,
		queryFn: async () => (await rpc.examples.booking.list({})).bookings
	}));
	const variantsQ = createQuery(() => ({
		queryKey: ['examples', 'variants'],
		initialData: data.variants,
		queryFn: async () => (await rpc.examples.store.variants({ q: '' })).variants
	}));
	const paymentsQ = createQuery(() => ({
		queryKey: ['examples', 'payments'],
		initialData: data.payments,
		queryFn: async () => (await rpc.manualPayments.list()).payments
	}));
	const customersQ = createQuery(() => ({
		queryKey: ['examples', 'customers'],
		initialData: data.customers,
		queryFn: async () => (await rpc.crm.list({ q: '' })).customers
	}));

	const today = new Date().toISOString().slice(0, 10);
	let bookDate = $state(today);
	let bookName = $state('');
	let bookPhone = $state('');
	let bookService = $state('');
	const slotsQ = createQuery(() => ({
		queryKey: ['examples', 'slots', bookDate],
		queryFn: async () =>
			(await rpc.examples.booking.slots({ date: bookDate, timezone: 'Africa/Cairo' })).slots
	}));
	let selectedSlot = $state('');

	let cart = $state<{ id: string; version: number; items: { variantId: string; qty: number }[] } | null>(null);
	let checkoutNonce = $state(crypto.randomUUID());
	let lastOrder = $state<string>('');

	let payPurpose = $state('');
	let payAmount = $state(4000);
	let payName = $state('');
	let payPhone = $state('');
	let received = $state<Record<string, number>>({});
	let proofNote = $state<Record<string, string>>({});

	let crmName = $state('');
	let crmPhone = $state('');

	let brandColor = $state('#0f766e'); // ui-quality-allow: color-picker default value (user data, not a design token)
	let brandWhatsapp = $state('');
	let brandTz = $state('Africa/Cairo');

	function fail(err: unknown) {
		toast.error(err instanceof Error ? err.message : m.error_generic());
	}

	const bookMut = createMutation(() => ({
		mutationFn: () =>
			rpc.examples.booking.create({
				customerName: bookName,
				phone: bookPhone,
				serviceName: bookService,
				startsAt: selectedSlot,
				timezone: 'Africa/Cairo'
			}),
		onSuccess: () => { toast.success(m.saved()); invalidate(); },
		onError: fail
	}));
	const cancelMut = createMutation(() => ({
		mutationFn: (b: { id: string; version: number }) =>
			rpc.examples.booking.transition({ id: b.id, to: 'cancelled', expectedVersion: b.version }),
		onSuccess: () => { toast.success(m.saved()); invalidate(); },
		onError: fail
	}));
	const seedMut = createMutation(() => ({
		mutationFn: () => rpc.examples.store.seedDemo(),
		onSuccess: () => invalidate(),
		onError: fail
	}));
	async function addToCart(variantId: string) {
		try {
			if (!cart) cart = (await rpc.examples.store.createCart({})).cart;
			const current = cart.items.find((i) => i.variantId === variantId)?.qty ?? 0;
			cart = (await rpc.examples.store.setCartItem({
				cartId: cart.id, variantId, qty: current + 1, expectedVersion: cart.version
			})).cart;
		} catch (err) { fail(err); }
	}
	async function checkout() {
		if (!cart) return;
		try {
			const { order } = await rpc.examples.store.checkout({
				cartId: cart.id, expectedVersion: cart.version, checkoutNonce
			});
			lastOrder = `${order.id.slice(0, 8)} · ${order.totalLabel}${order.replayed ? ' (replay)' : ''}`;
			cart = null;
			checkoutNonce = crypto.randomUUID();
			invalidate();
		} catch (err) { fail(err); }
	}
	const payMut = createMutation(() => ({
		mutationFn: () =>
			rpc.manualPayments.create({
				purpose: payPurpose,
				amountPiasters: Math.round(payAmount * 100),
				method: 'instapay',
				customerName: payName,
				phone: payPhone
			}),
		onSuccess: () => { toast.success(m.saved()); invalidate(); },
		onError: fail
	}));
	const proofMut = createMutation(() => ({
		mutationFn: (id: string) =>
			rpc.manualPayments.submitProof({ id, proofNote: proofNote[id] || 'proof sent on WhatsApp' }),
		onSuccess: () => invalidate(),
		onError: fail
	}));
	const reviewMut = createMutation(() => ({
		mutationFn: (input: { id: string; version: number; decision: 'approved' | 'rejected' }) =>
			rpc.manualPayments.review({
				id: input.id,
				decision: input.decision,
				expectedVersion: input.version,
				receivedAmountPiasters: received[input.id]
			}),
		onSuccess: () => { toast.success(m.saved()); invalidate(); },
		onError: fail
	}));
	const crmMut = createMutation(() => ({
		mutationFn: () => rpc.crm.upsert({ name: crmName, phone: crmPhone || undefined }),
		onSuccess: () => { toast.success(m.saved()); invalidate(); },
		onError: fail
	}));
	const brandMut = createMutation(() => ({
		mutationFn: () =>
			rpc.org.updateBranding({
				brandColor,
				whatsappPhone: brandWhatsapp || undefined,
				timezone: brandTz,
				publicEnabled: true
			}),
		onSuccess: () => toast.success(m.saved()),
		onError: fail
	}));
</script>

<section class="space-y-6 py-6">
	<div>
		<h1 class="type-page-title">{m.examples_title()}</h1>
		<p class="mt-2 text-muted-foreground">{m.examples_note()}</p>
		<p class="mt-2 text-sm">
			{m.ex_public_page()}:
			<a class="inline-flex min-h-11 items-center break-all font-semibold text-primary underline" href={`/t/${data.tenant.organizationSlug}`}>
				/t/{data.tenant.organizationSlug}
			</a>
		</p>
	</div>

	<Card class="space-y-4 p-5">
		<h2 class="flex items-center gap-2 type-headline-sm"><CalendarCheck class="size-5" />{m.ex_booking()}</h2>
		<div class="grid gap-3 sm:grid-cols-2">
			<div><Label for="bn">{m.ex_customer_name()}</Label><Input id="bn" bind:value={bookName} /></div>
			<div><Label for="bp">{m.ex_phone()}</Label><Input id="bp" bind:value={bookPhone} dir="ltr" /></div>
			<div><Label for="bs">{m.ex_service()}</Label><Input id="bs" bind:value={bookService} /></div>
			<div><Label for="bd">{m.ex_date()}</Label><Input id="bd" type="date" bind:value={bookDate} /></div>
		</div>
		<div class="flex flex-wrap gap-2" role="radiogroup" aria-label={m.ex_slot()}>
			{#each slotsQ.data ?? [] as slot (slot.startsAt)}
				<Button size="sm" variant={selectedSlot === slot.startsAt ? 'default' : 'outline'}
					onclick={() => (selectedSlot = slot.startsAt)}>{slot.label}</Button>
			{/each}
		</div>
		<Button disabled={!selectedSlot || !bookName || !bookPhone || bookMut.isPending}
			onclick={() => bookMut.mutate()}>{m.ex_book()}</Button>
		{#if (bookingsQ.data ?? []).length === 0}<p class="text-sm text-muted-foreground">{m.ex_no_bookings()}</p>{/if}
		<ul class="space-y-2">
			{#each bookingsQ.data ?? [] as b (b.id)}
				<li class="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
					<Badge variant="secondary">{b.status}</Badge>
					<span class="font-semibold">{b.customerName}</span>
					<span dir="ltr">{b.startsAt.slice(0, 16).replace('T', ' ')}</span>
					{#if b.whatsappLink}<a class="text-primary underline" href={b.whatsappLink} target="_blank" rel="noreferrer">{m.ex_whatsapp()}</a>{/if}
					{#if b.status === 'confirmed'}
						<Button size="sm" variant="outline" onclick={() => cancelMut.mutate(b)}>{m.ex_cancel()}</Button>
					{/if}
				</li>
			{/each}
		</ul>
	</Card>

	<Card class="space-y-4 p-5">
		<h2 class="flex items-center gap-2 type-headline-sm"><Store class="size-5" />{m.ex_store()}</h2>
		<Button size="sm" variant="outline" onclick={() => seedMut.mutate()}>{m.ex_seed()}</Button>
		{#if (variantsQ.data ?? []).length === 0}<p class="text-sm text-muted-foreground">{m.ex_no_products()}</p>{/if}
		<ul class="grid gap-2 sm:grid-cols-2">
			{#each variantsQ.data ?? [] as v (v.id)}
				<li class="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
					<span class="font-semibold">{v.productNameAr}</span>
					<Badge variant="secondary">{v.weightGrams}g</Badge>
					<span>{v.priceLabel}</span>
					<span class="text-muted-foreground">{m.ex_stock()}: {v.stock}</span>
					<Button size="sm" disabled={v.stock < 1} onclick={() => addToCart(v.id)}>{m.ex_add_cart()}</Button>
				</li>
			{/each}
		</ul>
		{#if cart}
			<p class="text-sm">{m.ex_cart()} v{cart.version} · {cart.items.reduce((a, i) => a + i.qty, 0)}</p>
			<Button onclick={checkout}>{m.ex_checkout()}</Button>
		{/if}
		{#if lastOrder}<p class="text-sm font-semibold">{lastOrder}</p>{/if}
	</Card>

	<Card class="space-y-4 p-5">
		<h2 class="flex items-center gap-2 type-headline-sm"><Wallet class="size-5" />{m.ex_payment()}</h2>
		<div class="grid gap-3 sm:grid-cols-2">
			<div><Label for="pp">{m.ex_purpose()}</Label><Input id="pp" bind:value={payPurpose} /></div>
			<div><Label for="pa">{m.ex_amount_egp()}</Label><Input id="pa" type="number" bind:value={payAmount} /></div>
			<div><Label for="pn">{m.ex_customer_name()}</Label><Input id="pn" bind:value={payName} /></div>
			<div><Label for="pph">{m.ex_phone()}</Label><Input id="pph" bind:value={payPhone} dir="ltr" /></div>
		</div>
		<Button disabled={!payPurpose || payMut.isPending} onclick={() => payMut.mutate()}>{m.ex_create_payment()}</Button>
		{#if (paymentsQ.data ?? []).length === 0}<p class="text-sm text-muted-foreground">{m.ex_no_payments()}</p>{/if}
		<ul class="space-y-2">
			{#each paymentsQ.data ?? [] as p (p.id)}
				<li class="space-y-2 rounded-lg border p-3 text-sm">
					<div class="flex flex-wrap items-center gap-2">
						<Badge variant="secondary">{p.status}</Badge>
						<span class="font-semibold">{p.purpose}</span>
						<span>{p.uniqueAmountLabel}</span>
						<code dir="ltr">{p.referenceCode}</code>
						{#if p.whatsappLink}<a class="text-primary underline" href={p.whatsappLink} target="_blank" rel="noreferrer">{m.ex_whatsapp()}</a>{/if}
					</div>
					<p class="text-muted-foreground">{p.instructionsAr}</p>
					{#if p.status === 'pending'}
						<div class="flex flex-wrap gap-2">
							<Input class="max-w-xs" placeholder={m.ex_proof()} bind:value={proofNote[p.id]} />
							<Button size="sm" variant="outline" onclick={() => proofMut.mutate(p.id)}>{m.ex_proof()}</Button>
						</div>
					{/if}
					{#if p.status === 'pending' || p.status === 'proof_submitted'}
						<div class="flex flex-wrap items-end gap-2">
							<div>
								<Label for={`recv-${p.id}`}>{m.ex_received_amount()}</Label>
								<Input id={`recv-${p.id}`} type="number" class="max-w-40" bind:value={received[p.id]} />
							</div>
							<Button size="sm" onclick={() => reviewMut.mutate({ id: p.id, version: p.version, decision: 'approved' })}>{m.ex_approve()}</Button>
							<Button size="sm" variant="outline" onclick={() => reviewMut.mutate({ id: p.id, version: p.version, decision: 'rejected' })}>{m.ex_reject()}</Button>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	</Card>

	<Card class="space-y-4 p-5">
		<h2 class="flex items-center gap-2 type-headline-sm"><Users class="size-5" />{m.ex_crm()}</h2>
		<div class="grid gap-3 sm:grid-cols-2">
			<div><Label for="cn">{m.ex_customer_name()}</Label><Input id="cn" bind:value={crmName} /></div>
			<div><Label for="cp">{m.ex_phone()}</Label><Input id="cp" bind:value={crmPhone} dir="ltr" /></div>
		</div>
		<Button disabled={!crmName || crmMut.isPending} onclick={() => crmMut.mutate()}>{m.ex_add_customer()}</Button>
		{#if (customersQ.data ?? []).length === 0}<p class="text-sm text-muted-foreground">{m.ex_no_customers()}</p>{/if}
		<ul class="space-y-2">
			{#each customersQ.data ?? [] as c (c.id)}
				<li class="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
					<span class="font-semibold">{c.name}</span>
					{#if c.phone}<span dir="ltr">{c.phone}</span>{/if}
					{#if c.whatsappLink}
						<a class="inline-flex items-center gap-1 text-primary underline" href={c.whatsappLink} target="_blank" rel="noreferrer">
							<MessageCircle class="size-4" />{m.ex_whatsapp()}
						</a>
					{/if}
				</li>
			{/each}
		</ul>
	</Card>

	<Card class="space-y-4 p-5">
		<h2 class="flex items-center gap-2 type-headline-sm"><Palette class="size-5" />{m.ex_brand()}</h2>
		<div class="grid gap-3 sm:grid-cols-3">
			<div><Label for="bc">{m.ex_brand_color()}</Label><Input id="bc" type="color" bind:value={brandColor} /></div>
			<div><Label for="bw">{m.ex_whatsapp()}</Label><Input id="bw" bind:value={brandWhatsapp} dir="ltr" /></div>
			<div><Label for="btz">{m.ex_timezone()}</Label><Input id="btz" bind:value={brandTz} dir="ltr" /></div>
		</div>
		<Button onclick={() => brandMut.mutate()}>{m.ex_save_branding()}</Button>
	</Card>
</section>
