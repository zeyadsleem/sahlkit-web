<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { authClient } from '#lib/auth-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import { PasswordStrength } from '#lib/features/auth/index.ts';
	import { validatePassword } from '#lib/domain/password-policy.ts';

	const token = $derived(page.url.searchParams.get('token'));
	const invalid = $derived(!token || page.url.searchParams.has('error'));
	let password = $state('');
	let busy = $state(false);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (busy || !token) return;
		if (validatePassword(password).length) { toast.error(m.password_hint()); return; }
		busy = true;
		try {
			const res = await authClient.resetPassword({ newPassword: password, token });
			if (res.error) {
				toast.error(m.reset_invalid());
				return;
			}
			toast.success(m.reset_success());
			await goto('/login');
		} catch {
			toast.error(m.error_generic());
		} finally {
			busy = false;
		}
	}
</script>

<Card class="mx-auto mt-10 w-full max-w-md p-6">
	<h1 class="type-page-title">{m.reset_password()}</h1>
	{#if invalid}
		<p class="mt-5 text-sm">{m.reset_invalid()}</p>
		<p class="mt-4 text-center text-sm">
			<a class="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline" href="/forgot-password">{m.send_reset_link()}</a>
		</p>
	{:else}
		<form class="mt-5 space-y-4" onsubmit={submit}>
			<div class="space-y-1.5">
				<Label for="password">{m.new_password()}</Label>
				<Input
					id="password"
					type="password"
					dir="ltr"
					required
					minlength={12}
					bind:value={password}
					autocomplete="new-password"
				/>
			</div>
			<Button type="submit" class="w-full" disabled={busy}>{m.reset_password()}</Button>
		</form>
	{/if}
	<p class="mt-4 text-center text-sm text-muted-foreground">
		<a class="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline" href="/login">{m.back_to_login()}</a>
	</p>
</Card>
