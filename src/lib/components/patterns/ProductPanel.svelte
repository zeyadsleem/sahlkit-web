<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import { m } from '#lib/paraglide/messages.js';
	import AppointmentCard from './AppointmentCard.svelte';
	import ChatBubble from './ChatBubble.svelte';
	import type { AppointmentStatus } from './StatusChip.svelte';

	export interface PanelAppointment {
		name: string;
		detail: string;
		time: string;
		status?: AppointmentStatus;
		statusLabel?: string;
	}

	let {
		title,
		url,
		kpis,
		appointments,
		question,
		answer,
		confirmation,
		locale,
		class: cls
	}: {
		title: string;
		url: string;
		kpis: { label: string; value: string }[];
		appointments: PanelAppointment[];
		question: string;
		answer: string;
		confirmation: string;
		locale?: 'ar' | 'en';
		class?: string;
	} = $props();
</script>

<!-- Signature pattern: live product panel (Stitch hero showcase, no photo):
     window bar + mini dashboard (KPIs + appointments) beside the assistant
     chat and WhatsApp confirmation. Outer rounded-xl, inner rounded-lg. -->
<section class={cn('rounded-xl border bg-muted/60 p-4 shadow-soft sm:p-5', cls)} aria-label={title}>
	<div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
		<p class="type-label-lg flex items-center gap-2">
			<span class="size-2.5 rounded-full bg-primary" aria-hidden="true"></span>
			{title} — {m.pattern_panel_live({}, { locale })}
		</p>
		<p class="type-label-md text-muted-foreground" dir="ltr">{url}</p>
	</div>

	<div class="mt-4 grid gap-4 md:grid-cols-12">
		<div class="flex flex-col gap-3 md:col-span-7">
			<div class="grid gap-2.5" style="grid-template-columns: repeat({Math.min(kpis.length, 3)}, minmax(0, 1fr))">
				{#each kpis as kpi (kpi.label)}
					<div class="rounded-md bg-card p-3">
						<p class="type-label-md text-muted-foreground">{kpi.label}</p>
						<p class="type-title-lg mt-0.5 tabular-nums">{kpi.value}</p>
					</div>
				{/each}
			</div>
			{#each appointments as appt (appt.name + appt.time)}
				<AppointmentCard
					name={appt.name}
					detail={appt.detail}
					time={appt.time}
					status={appt.status}
					statusLabel={appt.statusLabel}
					{locale}
					class="shadow-none"
				/>
			{/each}
		</div>

		<div class="flex flex-col gap-3 md:col-span-5">
			<div class="flex flex-col gap-2.5 rounded-lg border bg-card p-3.5">
				<ChatBubble from="customer" text={question} {locale} />
				<ChatBubble from="assistant" text={answer} {locale} />
			</div>
			<ChatBubble from="whatsapp" text={confirmation} {locale} />
		</div>
	</div>
</section>
