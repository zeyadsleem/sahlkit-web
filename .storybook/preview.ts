import '@fontsource/cairo/400.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import '../src/app.css';
import { definePreview } from '@storybook/sveltekit';
import { handlers } from '../tests/mocks/handlers';

// Arabic-first catalog: stories render RTL like the product default.
if (typeof document !== 'undefined') {
	document.documentElement.lang = 'ar';
	document.documentElement.dir = 'rtl';
}

/**
 * MSW in Storybook (no extra addon): a loader starts the browser worker
 * once with the same handlers the Vitest suite uses, so stories fetch real
 * URLs and MSW answers at the network boundary. Per-story override:
 * parameters.msw.handlers. Unhandled requests bypass (Storybook assets
 * must load); a worker failure never breaks a story.
 */
let workerPromise: Promise<import('msw/browser').SetupWorker> | null = null;
async function ensureWorker() {
	if (!workerPromise) {
		workerPromise = (async () => {
			const { setupWorker } = await import('msw/browser');
			const worker = setupWorker(...handlers);
			await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
			return worker;
		})();
	}
	return workerPromise;
}

export default definePreview({
	// Kinney/Storybook review: stories are the design-system contract.
	// Toolbar globals exercise every story RTL/LTR, light/dark, density
	// and radius without editing component code.
	globalTypes: {
		dir: { description: 'Direction', toolbar: { title: 'Dir', items: ['rtl', 'ltr'] } },
		theme: { description: 'Theme', toolbar: { title: 'Theme', items: ['light', 'dark'] } },
		density: {
			description: 'Density',
			toolbar: { title: 'Density', items: ['comfortable', 'compact'] }
		},
		radius: {
			description: 'Radius',
			toolbar: { title: 'Radius', items: ['0.625rem', '0.375rem', '0.75rem'] }
		}
	},
	initialGlobals: { dir: 'rtl', theme: 'light', density: 'comfortable', radius: '0.625rem' },
	decorators: [
		(story, context) => {
			if (typeof document !== 'undefined') {
				const g = context.globals as Record<string, string>;
				document.documentElement.dir = g.dir ?? 'rtl';
				document.documentElement.lang = g.dir === 'ltr' ? 'en' : 'ar';
				document.documentElement.classList.toggle('dark', g.theme === 'dark');
				document.documentElement.style.setProperty('--radius', g.radius ?? '0.625rem');
				document.documentElement.style.setProperty(
					'--identity-spacing',
					g.density === 'compact' ? '0.2rem' : '0.25rem'
				);
			}
			return story();
		}
	],
	loaders: [
		async (context) => {
			try {
				const worker = await ensureWorker();
				const override = (
					context.parameters as { msw?: { handlers?: Parameters<typeof worker.resetHandlers> } }
				)?.msw?.handlers;
				worker.resetHandlers(...(override ?? handlers));
			} catch {
				/* MSW is an enhancement in Storybook, never a hard dependency */
			}
			return {};
		}
	],
	parameters: {
		layout: 'centered',
		viewport: {
			options: {
				mobile360: { name: 'Mobile 360', styles: { width: '360px', height: '740px' } },
				mobile320: { name: 'Mobile 320', styles: { width: '320px', height: '640px' } },
				desktop1280: { name: 'Desktop 1280', styles: { width: '1280px', height: '800px' } }
			}
		},
		backgrounds: {
			options: {
				light: { name: 'Light', value: 'oklch(0.975 0.012 95)' },
				dark: { name: 'Dark', value: 'oklch(0.16 0.02 190)' }
			}
		}
	}
});
