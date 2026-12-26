<script lang="ts">
	import { cn } from '#lib/utils.ts';
	let { class: cls }: { class?: string } = $props();
</script>

<div aria-hidden="true" class={cn('animate-pulse rounded-xl bg-muted motion-reduce:animate-none', cls)}></div>
