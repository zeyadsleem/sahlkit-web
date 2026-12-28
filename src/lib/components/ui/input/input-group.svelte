<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';

	// Field with a leading icon INSIDE the input border (ui_geometry floor):
	// icon absolutely positioned at logical start, input gets ps-11 so text
	// never sits under it, in RTL and LTR alike. Usage:
	// <InputGroup>{#snippet icon()}<Search class="size-5" />{/snippet}
	//   <Input class="ps-11" … /></InputGroup>
	let {
		icon,
		children,
		class: cls
	}: { icon: Snippet; children: Snippet; class?: string } = $props();
</script>

<div class={cn('relative min-w-0 flex-1', cls)} data-slot="input-group">
	<span
		class="pointer-events-none absolute start-3 top-1/2 grid -translate-y-1/2 place-items-center text-muted-foreground [&_svg]:size-5"
		aria-hidden="true"
		data-slot="input-group-icon"
	>
		{@render icon()}
	</span>
	{@render children()}
</div>
