<script lang="ts">
	import { createForm } from '@tanstack/svelte-form';
	import { z } from 'zod';
	import { toast } from 'svelte-sonner';
	import { goto } from '$app/navigation';
	import { authClient } from '#lib/auth-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { LoaderCircle } from '@lucide/svelte';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import PasswordStrength from './PasswordStrength.svelte';
	import { validatePassword } from '#lib/domain/password-policy.ts';

	let { mode }: { mode: 'login' | 'signup' } = $props();
	const schema = z
		.object({ name: z.string().trim().max(80), email: z.email(), password: z.string().min(1) })
		.superRefine((v, ctx) => {
			if (mode !== 'signup') return;
			if (validatePassword(v.password, { email: v.email, name: v.name }).length)
				ctx.addIssue({ code: 'custom', path: ['password'], message: m.password_hint() });
		});
	const form = createForm(() => ({
		defaultValues: { name: '', email: '', password: '' },
		validators: { onSubmit: schema, onBlur: schema },
		onSubmit: async ({ value }) => {
			const res =
				mode === 'signup'
					? await authClient.signUp.email({
							name: value.name || value.email.split('@')[0],
							email: value.email,
							password: value.password
						})
					: await authClient.signIn.email({ email: value.email, password: value.password });
			if (res.error) {
				toast.error(res.error.message ?? m.error_generic());
				return;
			}
			await goto(mode === 'signup' ? '/onboarding' : '/admin', { invalidateAll: true });
		}
	}));
</script>

<Card class="mx-auto mt-10 w-full max-w-md p-6">
	<h1 class="type-page-title">{mode === 'signup' ? m.signup() : m.login()}</h1>
	<form
		class="mt-5 space-y-4"
		onsubmit={(e) => {
			e.preventDefault();
			form.handleSubmit();
		}}
	>
		{#if mode === 'signup'}
			<form.Field name="name">
				{#snippet children(field)}
					<div class="space-y-1.5">
						<Label for="name">{m.name()}</Label>
						<Input id="name" value={field.state.value} oninput={(e) => field.handleChange(e.currentTarget.value)} onblur={field.handleBlur} autocomplete="name" />
					</div>
				{/snippet}
			</form.Field>
		{/if}
		<form.Field name="email">
			{#snippet children(field)}
				<div class="space-y-1.5">
					<Label for="email">{m.email()}</Label>
					<Input id="email" type="email" dir="ltr" required value={field.state.value} oninput={(e) => field.handleChange(e.currentTarget.value)} onblur={field.handleBlur} autocomplete="email" />
				</div>
			{/snippet}
		</form.Field>
		<form.Field name="password">
			{#snippet children(field)}
				<div class="space-y-1.5">
					<Label for="password">{m.password()}</Label>
					<Input id="password" type="password" dir="ltr" required value={field.state.value} oninput={(e) => field.handleChange(e.currentTarget.value)} onblur={field.handleBlur} autocomplete={mode === 'signup' ? 'new-password' : 'current-password'} />
					{#if mode === 'signup'}<PasswordStrength password={field.state.value} />{/if}
				</div>
			{/snippet}
		</form.Field>
		<form.Subscribe>
			{#snippet children(state)}
				<Button type="submit" class="w-full" disabled={state.isSubmitting} aria-busy={state.isSubmitting}>
					{#if state.isSubmitting}<LoaderCircle class="animate-spin motion-reduce:animate-none" /> {m.saving()}{:else}{mode === 'signup' ? m.signup() : m.login()}{/if}
				</Button>
			{/snippet}
		</form.Subscribe>
	</form>
	{#if mode === 'login'}
		<p class="mt-4 text-center text-sm">
			<a class="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline" href="/forgot-password">{m.forgot_password()}</a>
		</p>
	{/if}
	<p class="mt-4 text-center text-sm text-muted-foreground">
		{#if mode === 'signup'}<a class="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline" href="/login">{m.login()}</a>{:else}<a class="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline" href="/signup">{m.signup()}</a>{/if}
	</p>
</Card>
