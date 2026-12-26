<script lang="ts">
	import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from '@lucide/svelte';
	import { cn } from '#lib/utils.ts';
	import { tv, type VariantProps } from 'tailwind-variants';
	import type { Snippet } from 'svelte';

	export const alertVariants = tv({
		base: 'relative flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-start text-sm [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0',
		variants: {
			variant: {
				default: 'border-border bg-card text-card-foreground',
				info: 'border-primary/30 bg-primary/10 text-foreground [&>svg]:text-primary',
				success: 'border-primary/30 bg-primary/10 text-foreground [&>svg]:text-primary',
				warning:
					'border-gold/50 bg-gold/15 text-foreground [&>svg]:text-amber-700 dark:[&>svg]:text-amber-300',
				destructive: 'border-destructive/40 bg-destructive/10 text-foreground [&>svg]:text-destructive'
			}
		},
		defaultVariants: { variant: 'default' }
	});

	type Variant = NonNullable<VariantProps<typeof alertVariants>['variant']>;
	const icons = {
		default: Info,
		info: Info,
		success: CircleCheck,
		warning: TriangleAlert,
		destructive: CircleAlert
	} as const;

	let {
		variant = 'default',
		title,
		class: cls,
		dismissible = false,
		ondismiss,
		children
	}: {
		variant?: Variant;
		title?: string;
		class?: string;
		dismissible?: boolean;
		ondismiss?: () => void;
		children: Snippet;
	} = $props();

	const Icon = $derived(icons[variant]);
	let visible = $state(true);
</script>

{#if visible}
	<div
		role={variant === 'destructive' ? 'alert' : 'status'}
		class={cn(alertVariants({ variant }), cls)}
	>
		<Icon aria-hidden="true" />
		<div class="min-w-0 flex-1">
			{#if title}<p class="font-bold">{title}</p>{/if}
			<div class="text-muted-foreground [&_p]:leading-relaxed">{@render children()}</div>
		</div>
		{#if dismissible}
			<button
				type="button"
				aria-label="إغلاق"
				class="-me-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground transition hover:bg-accent hover:text-foreground sm:size-9"
				onclick={() => {
					visible = false;
					ondismiss?.();
				}}
			>
				<X aria-hidden="true" />
			</button>
		{/if}
	</div>
{/if}
