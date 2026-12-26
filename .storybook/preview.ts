import '@fontsource-variable/cairo';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/700.css';
import '@fontsource-variable/inter';
import '../src/app.css';
import { definePreview } from '@storybook/sveltekit';

// Arabic-first catalog: stories render RTL like the product default.
if (typeof document !== 'undefined') {
	document.documentElement.lang = 'ar';
	document.documentElement.dir = 'rtl';
}

export default definePreview({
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
