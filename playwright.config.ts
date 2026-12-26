import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
	testDir: './e2e',
	timeout: 60_000,
	workers: 1, // shared local SQLite + signup rate limit
	use: { baseURL: 'http://localhost:4173' },
	projects: [
		{ name: 'mobile-360', use: { ...devices['Pixel 5'], viewport: { width: 360, height: 740 } } },
		{ name: 'mobile-320', use: { ...devices['Pixel 5'], viewport: { width: 320, height: 640 } } }
	],
	webServer: {
		command: './node_modules/.bin/vp preview --port 4173',
		env: {
			BETTER_AUTH_SECRET: 'e2e-throwaway-secret-0123456789',
			BETTER_AUTH_URL: 'http://localhost:4173'
		},
		url: 'http://localhost:4173',
		reuseExistingServer: !process.env.CI,
		timeout: 120_000
	}
});
