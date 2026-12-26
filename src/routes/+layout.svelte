<script lang="ts">
	import '@fontsource-variable/cairo';
	import '@fontsource/tajawal/400.css';
	import '@fontsource/tajawal/500.css';
	import '@fontsource/tajawal/700.css';
	import '@fontsource-variable/inter';
	import '../app.css';
	import { onMount } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { ModeWatcher, toggleMode } from 'mode-watcher';
	import { Toaster } from 'svelte-sonner';
	import { Moon, Sun, LayoutDashboard, Home, Bell, CircleUserRound } from '@lucide/svelte';
	import { onNavigate } from '$app/navigation';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, setLocale, getTextDirection } from '#lib/paraglide/runtime.js';
	import { registerWebMcpTools } from '#lib/webmcp.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import NotificationBell from '#lib/features/notifications/NotificationBell.svelte';
	import GlobalSearch from '#lib/features/search/GlobalSearch.svelte';
	import { page } from '$app/state';

	let { children, data } = $props();
	const queryClient = new QueryClient({
		defaultOptions: { queries: { staleTime: 30_000, retry: 1 } }
	});
	const locale = getLocale();

	onMount(registerWebMcpTools);

	// Animation-first theme toggle: circular View Transition reveal from the
	// button; instant when reduced-motion or unsupported.
	function toggleTheme(event: MouseEvent) {
		const root = document.documentElement;
		if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			toggleMode();
			return;
		}
		// Origin = the button's real center in layout-viewport coordinates.
		// event.clientX/clientY are visual-viewport coordinates: on mobile
		// (URL bar show/hide, pinch zoom, scroll) they drift away from the
		// icon, which is exactly the bug Zeyad saw. getBoundingClientRect
		// is in the same coordinate system as the view-transition snapshot.
		const target = (event.currentTarget as HTMLElement | null) ?? (event.target as HTMLElement);
		const rect = target.getBoundingClientRect();
		const vv = window.visualViewport;
		const x = rect.left + rect.width / 2 + (vv && vv.scale !== 1 ? vv.offsetLeft : 0);
		const y = rect.top + rect.height / 2 + (vv && vv.scale !== 1 ? vv.offsetTop : 0);
		root.style.setProperty('--vt-x', `${x}px`);
		root.style.setProperty('--vt-y', `${y}px`);
		root.dataset.themeAnim = '1';
		const transition = document.startViewTransition(() => toggleMode());
		transition.finished.finally(() => delete root.dataset.themeAnim);
	}
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<ModeWatcher />
<QueryClientProvider client={queryClient}>
	<div class="min-h-dvh">
		<header class="mx-auto flex w-full max-w-6xl flex-nowrap items-center justify-between gap-1.5 px-2.5 py-3 min-[400px]:px-3 sm:gap-2 sm:px-4 sm:py-4">
			<a href="/" class="flex min-h-11 shrink-0 items-center whitespace-nowrap font-display text-base font-extrabold min-[400px]:text-lg sm:text-xl">{m.app_name()}</a>
			<nav class="flex min-w-0 flex-nowrap items-center justify-end gap-1 sm:gap-1.5">
				<Button
					variant="outline"
					size="sm"
					class="shrink-0 gap-1 rounded-full px-2 text-xs min-[400px]:px-2.5 min-[400px]:text-[13px] sm:px-3.5"
					aria-label={locale === 'ar' ? 'EN / عربي — Switch to English' : 'EN / عربي — التبديل إلى العربية'}
					onclick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
				>
					<span class={locale === 'en' ? 'font-extrabold' : 'text-muted-foreground'}>EN</span>
					<span aria-hidden="true" class="text-muted-foreground">/</span>
					<span class={locale === 'ar' ? 'font-extrabold' : 'text-muted-foreground'}>عربي</span>
				</Button>
				<Button variant="ghost" size="icon" class="h-11 w-9 shrink-0 min-[400px]:w-10 sm:w-11" onclick={toggleTheme} aria-label="theme">
					<span class="grid transition-transform duration-500 motion-reduce:transition-none dark:rotate-180"><Sun class="hidden dark:block" /><Moon class="dark:hidden" /></span>
				</Button>
				{#if data.user}
					<GlobalSearch />
					<NotificationBell />
					<Button href="/admin" size="sm" class="hidden sm:inline-flex"><LayoutDashboard /> {m.cta_admin()}</Button>
				{:else}
					<Button href="/login" variant="ghost" size="sm" class="shrink-0 px-1.5 text-xs min-[400px]:px-2 min-[400px]:text-[13px] sm:px-3.5">{m.login()}</Button>
					<Button href="/signup" size="sm" class="hidden min-[430px]:inline-flex">{m.signup()}</Button>
				{/if}
			</nav>
		</header>
		<main class="mx-auto w-full max-w-6xl px-4 pb-24 sm:pb-16">{@render children()}</main>
		{#if data.user}
			<!-- Mobile bottom nav (max 4): clear targets, 56px tall. -->
			<nav
				class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-card/95 backdrop-blur sm:hidden"
				aria-label="mobile"
				style="padding-bottom: env(safe-area-inset-bottom)"
			>
				{#each [
					{ href: '/', label: m.home(), icon: Home },
					{ href: '/admin', label: m.cta_admin(), icon: LayoutDashboard },
					{ href: '/notifications', label: m.notifications(), icon: Bell },
					{ href: '/account', label: m.account(), icon: CircleUserRound }
				] as item (item.href)}
					<a
						href={item.href}
						aria-current={page.url.pathname === item.href ? 'page' : undefined}
						class="flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold {page.url.pathname === item.href
							? 'text-primary'
							: 'text-muted-foreground'}"
					>
						<item.icon class="size-5" />
						<span class="max-w-full truncate">{item.label}</span>
					</a>
				{/each}
			</nav>
		{/if}
	</div>
</QueryClientProvider>
<Toaster richColors position="top-center" dir={getTextDirection(locale)} />
