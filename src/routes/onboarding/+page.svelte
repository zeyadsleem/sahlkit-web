<script lang="ts">
	import { createForm } from '@tanstack/svelte-form';
	import { z } from 'zod';
	import { toast } from 'svelte-sonner';
	import { goto } from '$app/navigation';
	import { rpc } from '#lib/rpc-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';

	const form = createForm(() => ({
		defaultValues: { name: '' },
		validators: { onSubmit: z.object({ name: z.string().trim().min(2).max(80) }), onBlur: z.object({ name: z.string().trim().min(2).max(80) }) },
		onSubmit: async ({ value }) => {
			try {
				await rpc.org.create({ name: value.name });
				toast.success(m.saved());
				await goto('/admin', { invalidateAll: true });
			} catch {
				toast.error(m.error_generic());
			}
		}
	}));
</script>

<Card class="mx-auto mt-10 w-full max-w-md p-6">
	<h1 class="text-2xl font-bold">{m.create_org()}</h1>
	<form class="mt-5 space-y-4" onsubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
		<form.Field name="name">
			{#snippet children(field)}
				<div class="space-y-1.5">
					<Label for="org">{m.org_name()}</Label>
					<Input id="org" required value={field.state.value} oninput={(e) => field.handleChange(e.currentTarget.value)} onblur={field.handleBlur} />
				</div>
			{/snippet}
		</form.Field>
		<form.Subscribe>
			{#snippet children(state)}
				<Button type="submit" class="w-full" disabled={state.isSubmitting} aria-busy={state.isSubmitting}>
					{state.isSubmitting ? m.saving() : m.create_org()}
				</Button>
			{/snippet}
		</form.Subscribe>
	</form>
</Card>
