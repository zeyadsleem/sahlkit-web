import type { StorybookConfig } from '@storybook/sveltekit';

const config: StorybookConfig = {
	stories: ['../src/**/*.stories.@(svelte|ts)'],
	framework: '@storybook/sveltekit',
	// Serves mockServiceWorker.js (MSW) at the Storybook root only —
	// it is deliberately NOT in static/, so production never ships it.
	staticDirs: ['./public']
};

export default config;
