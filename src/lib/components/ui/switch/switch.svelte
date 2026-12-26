<script lang="ts">
	import { cn } from '#lib/utils.ts';
	let {
		checked = $bindable(false),
		label,
		disabled = false,
		onchange
	}: {
		checked?: boolean;
		label: string;
		disabled?: boolean;
		onchange?: (checked: boolean) => void;
	} = $props();
</script>

<button
	type="button"
	role="switch"
	aria-checked={checked}
	aria-label={label}
	{disabled}
	class="flex min-h-11 cursor-pointer items-center gap-3 text-start disabled:opacity-50"
	onclick={() => {
		checked = !checked;
		onchange?.(checked);
	}}
>
	<span
		class={cn(
			'relative h-7 w-12 shrink-0 rounded-full transition-colors',
			checked ? 'bg-primary' : 'bg-muted-foreground/40'
		)}
	>
		<span
			class={cn(
				'absolute top-1 size-5 rounded-full bg-white shadow transition-all',
				checked ? 'start-6' : 'start-1'
			)}
		></span>
	</span>
	<span class="text-sm font-medium">{label}</span>
</button>
