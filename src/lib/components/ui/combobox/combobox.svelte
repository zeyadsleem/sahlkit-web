<script lang="ts">
	/**
	 * Combobox is a docs composition in shadcn-svelte (no registry item):
	 * Popover + Command + Button, wired here once with Arabic defaults.
	 */
	import { Check, ChevronsUpDown } from '@lucide/svelte';
	import { tick } from 'svelte';
	import * as Command from '../command/index.ts';
	import * as Popover from '../popover/index.ts';
	import { Button } from '../button/index.ts';
	import { cn } from '#lib/utils.ts';

	let {
		options,
		value = $bindable(''),
		placeholder = 'اختر…',
		searchPlaceholder = 'ابحث…',
		emptyText = 'لا توجد نتائج',
		class: cls
	}: {
		options: Array<{ value: string; label: string }>;
		value?: string;
		placeholder?: string;
		searchPlaceholder?: string;
		emptyText?: string;
		class?: string;
	} = $props();

	let open = $state(false);
	let triggerRef = $state<HTMLElement>(null!);
	const selected = $derived(options.find((o) => o.value === value));
</script>

<Popover.Root bind:open>
	<Popover.Trigger bind:ref={triggerRef}>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="outline"
				role="combobox"
				aria-expanded={open}
				class={cn('w-64 justify-between font-normal', cls)}
			>
				{selected?.label ?? placeholder}
				<ChevronsUpDown class="opacity-50" />
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-64 p-0">
		<Command.Root>
			<Command.Input placeholder={searchPlaceholder} />
			<Command.List>
				<Command.Empty>{emptyText}</Command.Empty>
				<Command.Group>
					{#each options as option (option.value)}
						<Command.Item
							value={option.value}
							data-checked={value === option.value}
							onSelect={() => {
								value = option.value;
								open = false;
								tick().then(() => triggerRef.focus());
							}}
						>
							<Check class={cn('me-2', value !== option.value && 'text-transparent')} />
							{option.label}
						</Command.Item>
					{/each}
				</Command.Group>
			</Command.List>
		</Command.Root>
	</Popover.Content>
</Popover.Root>
