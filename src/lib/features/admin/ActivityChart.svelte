<script lang="ts">
	/**
	 * Standard admin chart on TanStack Charts (@tanstack/charts/svelte) —
	 * the template's single chart library (no LayerChart alongside).
	 * Bars = items created per day, line = audit events per day, real rows.
	 */
	import { barY, defineChart, lineY } from '@tanstack/charts';
	import { scaleBand } from '@tanstack/charts/scales/band';
	import { scaleLinear } from '@tanstack/charts/scales/linear';
	import { tooltip } from '@tanstack/charts/tooltip';
	import { Chart } from '@tanstack/charts/svelte';
	import { m } from '#lib/paraglide/messages.js';

	interface DayRow {
		day: string;
		label: string;
		items: number;
		events: number;
	}
	let { series }: { series: DayRow[] } = $props();

	const definition = $derived(
		defineChart(
			{
				marks: [
					barY(series, {
						id: 'items-created',
						x: 'label',
						y: 'items',
						inset: 2,
						fill: 'oklch(0.55 0.11 175)'
					}),
					lineY(series, {
						id: 'audit-events',
						x: 'label',
						y: 'events',
						points: true,
						stroke: 'oklch(0.72 0.13 85)'
					})
				],
				scales: {
					x: {
						scale: () =>
							scaleBand<string>()
								.domain(series.map((r) => r.label))
								.padding(0.25)
					},
					y: { scale: scaleLinear, nice: true, grid: true }
				}
			},
			{ tooltip }
		)
	);
</script>

<div dir="ltr" class="w-full overflow-hidden">
	<Chart {definition} ariaLabel={m.activity_14d()} height={220} initialWidth={320} />
</div>
<p class="mt-1 flex flex-wrap gap-4 text-xs text-muted-foreground">
	<span class="flex items-center gap-1.5">
		<span class="inline-block size-2.5 rounded-sm" style="background: oklch(0.55 0.11 175)"></span>
		{m.chart_items_created()}
	</span>
	<span class="flex items-center gap-1.5">
		<span class="inline-block size-2.5 rounded-full" style="background: oklch(0.72 0.13 85)"></span>
		{m.chart_events()}
	</span>
</p>
