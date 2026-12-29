<script lang="ts">
	import { Dialog as UiDialog } from '@ui-sdk/svelte/dialog';
	import type { Snippet } from 'svelte';
	let { open = $bindable(false), children }: { open?: boolean; children: Snippet } = $props();
</script>

<!-- UI SDK focus/Escape/outside-press behavior; look comes from DESIGN.md tokens. -->
<UiDialog bind:open>{@render children()}</UiDialog>
