<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.ts';
	import StatusChip from './StatusChip.svelte';
	import type { AppointmentStatus } from './types.ts';

	let {
		name,
		detail,
		time,
		status,
		statusLabel,
		locale,
		actions,
		class: cls
	}: {
		name: string;
		detail?: string;
		time?: string;
		status?: AppointmentStatus;
		statusLabel?: string;
		locale?: 'ar' | 'en';
		actions?: Snippet;
		class?: string;
	} = $props();
</script>

<!-- Signature pattern: one appointment row-card (Stitch rounded-lg card,
     title-md name, body-md detail, StatusChip). Used in dashboard lists,
     provider view, customer appointments and the hero ProductPanel. -->
<article class={cn('rounded-lg border bg-card p-4 text-card-foreground shadow-soft', cls)}>
	<div class="flex flex-wrap items-start justify-between gap-2">
		<div class="min-w-0">
			<h3 class="type-title-md"><bdi>{name}</bdi></h3>
			{#if detail}<p class="type-body-md mt-0.5 text-muted-foreground">{detail}</p>{/if}
		</div>
		<div class="flex shrink-0 items-center gap-2">
			{#if time}<span class="type-label-lg tabular-nums">{time}</span>{/if}
			{#if status}<StatusChip {status} label={statusLabel} {locale} />{/if}
		</div>
	</div>
	{#if actions}
		<div class="mt-3 flex flex-wrap gap-2">{@render actions()}</div>
	{/if}
</article>
