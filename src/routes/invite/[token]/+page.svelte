<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { LoaderCircle, MailCheck } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { rpc } from '#lib/rpc-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';

	let busy = $state(false);
	let error = $state('');
	const token = page.params.token ?? '';

	async function accept() {
		busy = true;
		error = '';
		try {
			await rpc.members.acceptInvitation({ token });
			toast.success(m.saved());
			await goto('/admin', { invalidateAll: true });
		} catch (err) {
			error =
				err instanceof Error && err.message && err.message !== 'unauthorized'
					? err.message
					: m.invite_accept_hint();
			if (err instanceof Error && err.message === 'unauthorized') {
				await goto(`/login?next=/invite/${token}`);
			}
		} finally {
			busy = false;
		}
	}
</script>

<Card class="mx-auto mt-10 w-full max-w-md p-6 text-center">
	<MailCheck class="mx-auto size-10 text-primary" />
	<h1 class="mt-3 type-page-title">{m.accept_invite()}</h1>
	<p class="mt-2 text-sm text-muted-foreground">{m.invite_accept_hint()}</p>
	{#if error}
		<p class="mt-3 text-sm font-medium text-destructive" role="alert">{error}</p>
	{/if}
	<Button class="mt-5 w-full" disabled={busy} aria-busy={busy} onclick={accept}>
		{#if busy}<LoaderCircle class="animate-spin motion-reduce:animate-none" /> {m.saving()}{:else}{m.accept_invite()}{/if}
	</Button>
	<p class="mt-4 text-sm text-muted-foreground">
		<a class="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline" href="/login">{m.login()}</a> · <a class="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline" href="/signup">{m.signup()}</a>
	</p>
</Card>
