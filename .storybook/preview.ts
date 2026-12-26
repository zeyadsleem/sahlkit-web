import '@fontsource-variable/cairo';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/700.css';
import '@fontsource-variable/inter';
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
		backgrounds: {
			options: {
				light: { name: 'Light', value: 'oklch(0.975 0.012 95)' },
				dark: { name: 'Dark', value: 'oklch(0.16 0.02 190)' }
			}
		}
	}
});
