import { tv, type VariantProps } from 'tailwind-variants';

export const codeBlockLineVariants = tv({
	base: "-mx-3 px-3 in-data-numbered:gap-x-3 before:min-w-6 before:text-end before:text-muted-foreground after:start-1 after:text-muted-foreground group-data-[size=sm]/code-block:-mx-2.5 group-data-[size=sm]/code-block:px-2.5 relative block min-h-lh after:absolute after:top-0 after:select-none in-data-numbered:col-span-2 in-data-numbered:grid in-data-numbered:grid-cols-subgrid in-data-numbered:[counter-increment:line] in-data-numbered:before:content-[counter(line)] in-data-numbered:before:select-none in-data-numbered:supports-[content:counter(line)_/_'']:before:content-[counter(line)_/_'']",
	variants: {
		variant: {
			default: '',
			added: "bg-muted after:content-['+']",
			removed: "bg-destructive/10 after:text-destructive after:content-['−']",
			highlighted: 'bg-muted'
		}
	},
	defaultVariants: {
		variant: 'default'
	}
});

export type CodeBlockLineVariant = VariantProps<typeof codeBlockLineVariants>['variant'];

// One highlighted token, such as one returned by `useHighlightedCode`.
export type CodeBlockLineToken = {
	content: string;
	style?: string;
	class?: string;
};
