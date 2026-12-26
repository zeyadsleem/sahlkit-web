<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<!-- Presentational shadcn-style primitive only: sorting/filtering/pagination
     state belongs to TanStack Table (AGENTS.md), never hand-built here.
     The wrapper scrolls horizontally on small screens; logical properties
     keep RTL correct. -->
<div class="w-full overflow-x-auto rounded-2xl border bg-card shadow-soft">
	<table class={cn('w-full caption-bottom text-sm', cls)}>{@render children()}</table>
</div>
