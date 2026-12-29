<script lang="ts">
	import { Popover as UiPopover } from '@ui-sdk/svelte/popover';
	import type { Snippet } from 'svelte';
	let { open = $bindable(false), presentation = 'popover', children }: { open?: boolean; presentation?: 'auto' | 'popover' | 'sheet'; children: Snippet } = $props();
</script>

<!-- UI SDK placement/focus/dismissal behavior; look from DESIGN.md tokens. -->
<UiPopover bind:open {presentation}>{@render children()}</UiPopover>
