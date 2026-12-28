<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { authClient } from '#lib/auth-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';

	let email = $state('');
	let sent = $state(false);
	let busy = $state(false);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		busy = true;
		try {
			// Always show the same confirmation whether or not the email
			// exists, so the form cannot be used to enumerate accounts.
			await authClient.requestPasswordReset({ email, redirectTo: '/reset-password' });
			sent = true;
		} catch {
			toast.error(m.error_generic());
		} finally {
			busy = false;
		}
	}
</script>

<Card class="mx-auto mt-10 w-full max-w-md p-6">
	<h1 class="type-page-title">{m.forgot_password()}</h1>
	{#if sent}
		<p class="mt-5 text-sm">{m.reset_sent()}</p>
	{:else}
		<form class="mt-5 space-y-4" onsubmit={submit}>
			<div class="space-y-1.5">
				<Label for="email">{m.email()}</Label>
				<Input
					id="email"
					type="email"
					dir="ltr"
					required
					bind:value={email}
					autocomplete="email"
				/>
			</div>
			<Button type="submit" class="w-full" disabled={busy}>{m.send_reset_link()}</Button>
		</form>
	{/if}
	<p class="mt-4 text-center text-sm text-muted-foreground">
		<a class="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline" href="/login">{m.back_to_login()}</a>
	</p>
</Card>
