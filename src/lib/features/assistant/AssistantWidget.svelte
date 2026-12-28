<script lang="ts">
	import { Bot, Send, X } from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	let { bookHref = '/examples', bookLabel = '' }: { bookHref?: string; bookLabel?: string } = $props();
	let open = $state(false);
	let log = $state<{ from: 'bot' | 'user'; text: string }[]>([]);
	const qa = [
		{ q: () => m.assistant_q1(), a: () => m.assistant_a1() },
		{ q: () => m.assistant_q2(), a: () => m.assistant_a2() }
	];
	function ask(item: (typeof qa)[number]) {
		log = [...log, { from: 'user', text: item.q() }, { from: 'bot', text: item.a() }];
	}
</script>

<div class="fixed end-4 bottom-20 z-50 sm:bottom-6">
	{#if open}
		<section class="glass mb-3 w-[min(22rem,calc(100vw-2rem))] rounded-xl p-4 shadow-lift" aria-label={m.assistant_title()}>
			<header class="flex items-center gap-3">
				<span class="brand-panel flex size-10 items-center justify-center rounded-full"><Bot class="size-5" /></span>
				<div class="min-w-0 flex-1">
					<p class="font-bold">{m.assistant_title()}</p>
					<p class="type-label-md text-muted-foreground">{m.assistant_demo()}</p>
				</div>
				<Button variant="ghost" size="icon" class="size-11" onclick={() => (open = false)} aria-label={m.assistant_close()}><X class="size-5" /></Button>
			</header>
			<div class="mt-4 max-h-72 space-y-2 overflow-y-auto" aria-live="polite">
				<p class="max-w-[85%] rounded-lg rounded-ss-sm bg-muted px-3.5 py-2.5 text-sm leading-relaxed">{m.assistant_hello()}</p>
				{#each log as msg, i (i)}
					<p class="max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed {msg.from === 'user' ? 'ms-auto rounded-se-sm bg-primary text-primary-foreground' : 'rounded-ss-sm bg-muted'}">{msg.text}</p>
				{/each}
			</div>
			<div class="mt-4 flex flex-wrap gap-2">
				{#each qa as item (item.q())}
					<Button variant="outline" size="sm" class="min-h-11 rounded-full" onclick={() => ask(item)}>{item.q()}</Button>
				{/each}
				{#if bookLabel}
					<Button href={bookHref} size="sm" class="min-h-11 rounded-full">{bookLabel}<Send class="size-4 ltr:-scale-x-100" /></Button>
				{/if}
			</div>
		</section>
	{/if}
	<Button class="ms-auto flex size-14 rounded-full shadow-lift" onclick={() => (open = !open)} aria-label={m.assistant_open()} aria-expanded={open}>
		<Bot class="size-6" />
	</Button>
</div>
