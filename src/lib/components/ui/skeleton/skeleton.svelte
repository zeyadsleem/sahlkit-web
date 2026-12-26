<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { HTMLAttributes } from 'svelte/elements';
	let {
		class: cls,
		ref = $bindable(null),
		...rest
	}: { class?: string; ref?: HTMLDivElement | null } & HTMLAttributes<HTMLDivElement> = $props();
</script>

<div
	bind:this={ref}
	aria-hidden="true"
	class={cn('animate-pulse rounded-xl bg-muted motion-reduce:animate-none', cls)}
	{...rest}
></div>
