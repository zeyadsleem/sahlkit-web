<script lang="ts">
	import { Bot, MessageCircleCheck } from '@lucide/svelte';
	import { cn } from '#lib/utils.ts';
	import { m } from '#lib/paraglide/messages.js';

	let {
		from,
		text,
		title,
		locale,
		class: cls
	}: {
		from: 'customer' | 'assistant' | 'whatsapp';
		text: string;
		title?: string;
		locale?: 'ar' | 'en';
		class?: string;
	} = $props();
</script>

<!-- Signature pattern: assistant / customer / WhatsApp-confirmation bubble
     (Stitch rounded-lg, body-md). Customer aligns to inline-end. -->
{#if from === 'customer'}
	<div class={cn('flex justify-end', cls)}>
		<p class="type-body-md max-w-[85%] rounded-lg rounded-ee-sm border bg-card px-3.5 py-2.5 text-card-foreground">
			{text}
		</p>
	</div>
{:else if from === 'assistant'}
	<div class={cn('flex flex-col gap-1.5', cls)}>
		<p class="type-label-md flex items-center gap-1.5 text-primary">
			<Bot class="size-4" aria-hidden="true" />
			{title ?? m.pattern_assistant({}, { locale })}
		</p>
		<p class="type-body-md max-w-[92%] self-start rounded-lg rounded-ss-sm bg-secondary px-3.5 py-2.5 text-secondary-foreground">
			{text}
		</p>
	</div>
{:else}
	<div class={cn('rounded-lg bg-whatsapp p-3.5 text-whatsapp-foreground', cls)}>
		<p class="type-label-md flex items-center gap-1.5">
			<MessageCircleCheck class="size-4" aria-hidden="true" />
			{title ?? m.pattern_whatsapp({}, { locale })}
		</p>
		<p class="type-body-md mt-1">{text}</p>
	</div>
{/if}
