<script lang="ts">
	import '@fontsource/cairo/400.css';
	import '@fontsource/cairo/500.css';
	import '@fontsource/cairo/600.css';
	import '@fontsource/cairo/700.css';
	import '@fontsource/cairo/800.css';
	import '@fontsource/instrument-sans/400.css';
	import '@fontsource/instrument-sans/500.css';
	import '@fontsource/instrument-sans/600.css';
	import '@fontsource/instrument-sans/700.css';
	import '@fontsource/source-code-pro/400.css';
	import '@fontsource/source-code-pro/600.css';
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
	import BottomNav from '#lib/features/navigation/BottomNav.svelte';
	import { page } from '$app/state';

	let { children, data } = $props();
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { staleTime: 30_000, gcTime: 5 * 60_000, retry: 1, refetchOnWindowFocus: false }
		}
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
	// Native page transition (View Transitions API): only page content
	// animates (CSS names header/bottom-nav as persistent chrome).
	// Never blocks navigation: a skipped/failed transition resolves anyway.
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		if (!navigation.to || navigation.from?.url.pathname === navigation.to.url.pathname) return;
		return new Promise<void>((resolve) => {
			let resolved = false;
			const done = () => {
				if (!resolved) { resolved = true; resolve(); }
			};
			try {
				const transition = document.startViewTransition(async () => {
					done();
					await navigation.complete;
				});
				transition.finished.catch(() => undefined);
			} catch {
				done();
			}
			setTimeout(done, 500);
		});
	});
</script>

<ModeWatcher />
<QueryClientProvider client={queryClient}>
	<div class="min-h-dvh">
		<header class="app-header canvas flex flex-nowrap items-center justify-between gap-1.5 px-2.5 py-3 min-[400px]:px-3 sm:gap-2 sm:px-4 sm:py-4">
			<a href="/" class="flex min-h-11 shrink-0 items-center whitespace-nowrap font-display text-base font-extrabold min-[400px]:text-lg sm:text-xl">{m.app_name()}</a>
			<nav class="flex min-w-0 flex-nowrap items-center justify-end gap-1 sm:gap-1.5">
				<Button
					variant="outline"
					size="sm"
					class="shrink-0 gap-1 rounded-full px-2 text-xs min-[400px]:px-2.5 min-[400px]:text-[13px] sm:px-3.5"
					aria-label={locale === 'ar' ? m.nav_lang_switch_en() : m.nav_lang_switch_ar()}
					onclick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
				>
					<span class={locale === 'en' ? 'font-extrabold' : 'text-muted-foreground'}>EN</span>
					<span aria-hidden="true" class="text-muted-foreground">/</span>
					<span class={locale === 'ar' ? 'font-extrabold' : 'text-muted-foreground'}>عربي</span>
				</Button>
				<Button variant="ghost" size="icon" class="h-11 w-9 shrink-0 min-[400px]:w-10 sm:w-11" onclick={toggleTheme} aria-label={m.nav_theme_toggle()}>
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
		<main class="page-content canvas pb-24 sm:pb-16">{@render children()}</main>
		{#if data.user}
			<BottomNav
				label={m.nav_mobile()}
				items={[
					{ href: '/', label: m.home(), icon: Home },
					{ href: '/admin', label: m.cta_admin(), icon: LayoutDashboard },
					{ href: '/notifications', label: m.notifications(), icon: Bell },
					{ href: '/account', label: m.account(), icon: CircleUserRound }
				]}
			/>
		{/if}
	</div>
</QueryClientProvider>
<Toaster richColors position="top-center" dir={getTextDirection(locale)} />
