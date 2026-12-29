export { default as Select } from './select.svelte';

export interface SelectOption {
	value: string;
	label: string;
	disabled?: boolean;
}
