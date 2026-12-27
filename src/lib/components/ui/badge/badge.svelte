<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let {
		class: cls,
		variant = 'secondary',
		children
	}: { class?: string; variant?: 'default' | 'secondary' | 'outline' | 'gold' | 'danger' | 'success'; children: Snippet } = $props();
	const styles = {
		default: 'bg-primary text-primary-foreground',
		secondary: 'bg-secondary text-secondary-foreground',
		outline: 'border text-muted-foreground',
		gold: 'bg-gold/20 text-warning',
		danger: 'bg-destructive/10 text-destructive',
		success: 'bg-success/10 text-success'
	};
</script>

<span class={cn('inline-flex items-center gap-1.5 type-label-md rounded-full px-2.5 py-1 [&_svg]:size-3.5', styles[variant], cls)}>
	{@render children()}
</span>
