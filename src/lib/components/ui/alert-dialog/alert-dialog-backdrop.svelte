<script lang="ts">
	import { AlertDialogBackdrop as UiBackdrop } from '@ui-sdk/svelte/alert-dialog';
	import { cn } from '#lib/utils.ts';
	let { class: cls }: { class?: string } = $props();
</script>

<UiBackdrop class={cn('fixed inset-0 z-[60] bg-black/50', cls)} />
