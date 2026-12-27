<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import { m } from '#lib/paraglide/messages.js';

	export type AppointmentStatus = 'confirmed' | 'pending' | 'cancelled' | 'completed' | 'no_show';

	let {
		status,
		label,
		locale,
		class: cls
	}: {
		status: AppointmentStatus;
		label?: string;
		/** Render labels in this locale regardless of the app locale (stories/matrix). */
		locale?: 'ar' | 'en';
		class?: string;
	} = $props();

	const styles: Record<AppointmentStatus, string> = {
		confirmed: 'bg-success/10 text-success',
		pending: 'bg-warning/15 text-warning',
		cancelled: 'bg-destructive/10 text-destructive',
		completed: 'bg-secondary text-secondary-foreground',
		no_show: 'bg-muted text-muted-foreground'
	};
	const dots: Record<AppointmentStatus, string> = {
		confirmed: 'bg-success',
		pending: 'bg-warning',
		cancelled: 'bg-destructive',
		completed: 'bg-secondary-foreground',
		no_show: 'bg-muted-foreground'
	};
	const labels: Record<AppointmentStatus, () => string> = {
		confirmed: () => m.pattern_status_confirmed({}, { locale }),
		pending: () => m.pattern_status_pending({}, { locale }),
		cancelled: () => m.pattern_status_cancelled({}, { locale }),
		completed: () => m.pattern_status_completed({}, { locale }),
		no_show: () => m.pattern_status_no_show({}, { locale })
	};
</script>

<!-- Signature pattern: appointment status pill (Stitch chip: rounded-full,
     label-md). One component everywhere a booking status appears. -->
<span
	class={cn(
		'type-label-md inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 whitespace-nowrap',
		styles[status],
		cls
	)}
>
	<span class={cn('size-1.5 rounded-full', dots[status])} aria-hidden="true"></span>
	{label ?? labels[status]()}
</span>
