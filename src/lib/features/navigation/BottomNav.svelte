<script lang="ts">
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import { isActivePath } from './nav.ts';

	export type BottomNavItem = {
		href: string;
		label: string;
		icon: Component<{ class?: string }>;
		match?: string[];
	};

	let { items, label }: { items: BottomNavItem[]; label: string } = $props();
</script>

<!-- Mobile bottom nav (max 4). Active tab: aria-current + pill indicator
     that morphs between tabs via a shared view-transition-name (native
     web animation), plus a CSS transition fallback. -->
<nav
	class="app-bottom-nav fixed inset-x-0 bottom-0 z-40 grid border-t bg-card/95 backdrop-blur sm:hidden"
	style="grid-template-columns: repeat({items.length}, minmax(0, 1fr)); padding-bottom: env(safe-area-inset-bottom)"
	aria-label={label}
>
	{#each items as item (item.href)}
		{@const active = isActivePath(page.url.pathname, item.href, item.match)}
		<a
			href={item.href}
			data-sveltekit-preload-data="tap"
			aria-current={active ? 'page' : undefined}
			data-active={active || undefined}
			class="relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] transition-colors duration-200 motion-reduce:transition-none {active
				? 'font-extrabold text-primary'
				: 'font-semibold text-muted-foreground'}"
		>
			<span
				class="relative grid h-7 w-14 place-items-center rounded-full transition-colors duration-200 motion-reduce:transition-none {active
					? 'bottom-nav-indicator bg-primary/12'
					: ''}"
			>
				<item.icon class="size-5" />
			</span>
			<span class="max-w-full truncate">{item.label}</span>
		</a>
	{/each}
</nav>
