<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<div class={cn('rounded-lg border bg-card text-card-foreground shadow-soft', cls)}>
	{@render children()}
</div>
