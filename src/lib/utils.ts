import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

// Type helpers shadcn-svelte registry components import from $lib/utils.
export type WithoutChild<T> = T extends { child?: never } ? Omit<T, 'child'> : T;
export type WithoutChildren<T> = T extends { children?: never } ? Omit<T, 'children'> : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends Element = HTMLElement> = T & { ref?: U | null };
