import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
	testDir: './e2e',
	timeout: 60_000,
	workers: 1, // shared local SQLite + signup rate limit
	// Failure evidence for humans + agents: HTML report, machine JSON
	// (scripts/failure-dossier.mjs summarizes it), terminal list.
	reporter: [
		['list'],
		['html', { open: 'never', outputFolder: 'playwright-report' }],
		['json', { outputFile: 'test-results/results.json' }]
	],
	expect: {
		toHaveScreenshot: {
			animations: 'disabled',
			caret: 'hide',
			maxDiffPixelRatio: 0.01
		}
	},
	use: {
		baseURL: 'http://localhost:4173',
		// Keep the evidence only when something actually failed.
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
		video: 'retain-on-failure'
	},
	projects: [
		{
			name: 'mobile-360',
			testIgnore: /(screens|visual|geometry)\.spec\.ts/,
			use: { ...devices['Pixel 5'], viewport: { width: 360, height: 740 } }
		},
		{
			name: 'mobile-320',
			testIgnore: /(screens|visual|geometry)\.spec\.ts/,
			use: { ...devices['Pixel 5'], viewport: { width: 320, height: 640 } }
		},
		{
			// Screen matrix (320/360/1280 × RTL/LTR × light/dark × axe) drives
			// its own viewports from e2e/screens.spec.ts.
			name: 'desktop-1280',
			testMatch: /(screens|geometry)\.spec\.ts/,
			use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }
		},
		{
			// Visual regression baselines (e2e/visual.spec.ts drives its own
			// viewports/themes). Update: pnpm run test:visual:update
			name: 'visual',
			testMatch: /visual\.spec\.ts/,
			use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }
		}
	],
	webServer: {
		command: './node_modules/.bin/vp preview --port 4173',
		env: {
			BETTER_AUTH_SECRET: 'e2e-throwaway-secret-0123456789',
			ENVIRONMENT: 'test',
			BETTER_AUTH_URL: 'http://localhost:4173'
		},
		url: 'http://localhost:4173',
		// Never reuse a server someone left running: a stale preview serves
		// HTML referencing asset hashes from an older build, the stylesheet
		// 404s, and every screen test fails on an unstyled page (phantom
		// horizontal-overflow / axe-contrast / touch-target failures).
		// The test:e2e* scripts build first, then this starts that build.
		reuseExistingServer: false,
		timeout: 120_000
	}
});
