<script lang="ts">
	import { AlertDialog as UiAlertDialog } from '@ui-sdk/svelte/alert-dialog';
	import type { Snippet } from 'svelte';
	let { open = $bindable(false), onOpenChange, children }: { open?: boolean; onOpenChange?: (open: boolean, details: { returnValue?: string }) => void; children: Snippet } = $props();
</script>

<!-- UI SDK confirmation behavior; never window.confirm. -->
<UiAlertDialog bind:open {onOpenChange}>{@render children()}</UiAlertDialog>
