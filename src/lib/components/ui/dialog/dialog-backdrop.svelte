<script lang="ts">
	import { DialogBackdrop as UiBackdrop } from '@ui-sdk/svelte/dialog';
	import { cn } from '#lib/utils.ts';
	let { class: cls }: { class?: string } = $props();
</script>

<UiBackdrop class={cn('fixed inset-0 z-[60] bg-black/50', cls)} />
