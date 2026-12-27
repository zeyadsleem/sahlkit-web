<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import { m } from '#lib/paraglide/messages.js';

	export type AppointmentStatus = 'confirmed' | 'pending' | 'cancelled' | 'completed' | 'no_show';

	let {
		status,
		label,
		class: cls
	}: { status: AppointmentStatus; label?: string; class?: string } = $props();

	const styles: Record<AppointmentStatus, string> = {
		confirmed: 'bg-primary/10 text-primary',
		pending: 'bg-gold/20 text-amber-700 dark:text-amber-300',
		cancelled: 'bg-destructive/10 text-destructive',
		completed: 'bg-secondary text-secondary-foreground',
		no_show: 'bg-muted text-muted-foreground'
	};
	const dots: Record<AppointmentStatus, string> = {
		confirmed: 'bg-primary',
		pending: 'bg-gold',
		cancelled: 'bg-destructive',
		completed: 'bg-secondary-foreground',
		no_show: 'bg-muted-foreground'
	};
	const labels: Record<AppointmentStatus, () => string> = {
		confirmed: () => m.pattern_status_confirmed(),
		pending: () => m.pattern_status_pending(),
		cancelled: () => m.pattern_status_cancelled(),
		completed: () => m.pattern_status_completed(),
		no_show: () => m.pattern_status_no_show()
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
