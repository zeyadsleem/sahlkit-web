import { tv, type VariantProps } from 'tailwind-variants';

export const buttonVariants = tv({
	base: 'inline-flex items-center justify-center gap-2 whitespace-nowrap type-label-lg rounded-md transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0 cursor-pointer select-none',
	variants: {
		variant: {
			default:
				'bg-primary text-primary-foreground shadow-[0_6px_16px_-6px_var(--primary)] hover:brightness-110 hover:-translate-y-px active:translate-y-0 active:scale-[0.98]',
			secondary: 'bg-secondary text-secondary-foreground hover:bg-accent',
			outline:
				'border border-input bg-card shadow-soft hover:border-primary/40 hover:bg-accent/60 hover:text-accent-foreground active:scale-[0.98]',
			ghost: 'hover:bg-accent/70 hover:text-accent-foreground active:scale-[0.98]',
			destructive: 'bg-destructive text-destructive-foreground hover:brightness-110',
			gold: 'bg-gold text-gold-foreground shadow-sm hover:brightness-105 active:scale-[0.98]',
			link: 'text-primary underline-offset-4 hover:underline'
		},
		size: {
			default: 'min-h-11 px-5 py-2.5',
			sm: 'type-label-md min-h-11 px-3.5 py-2 rounded-md sm:min-h-9',
			lg: 'type-title-md min-h-[52px] px-7 py-3 rounded-md',
			icon: 'h-11 w-11 rounded-md',
			xs: 'type-label-md min-h-9 px-2.5 py-1.5 rounded-md',
			'icon-xs': 'h-9 w-9 rounded-md',
			'icon-sm': 'h-10 w-10 rounded-md sm:h-9 sm:w-9',
			'icon-lg': 'h-12 w-12 rounded-md'
		}
	},
	defaultVariants: { variant: 'default', size: 'default' }
});

export type ButtonVariant = VariantProps<typeof buttonVariants>['variant'];
export type ButtonSize = VariantProps<typeof buttonVariants>['size'];
