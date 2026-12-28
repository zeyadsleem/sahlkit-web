<script lang="ts">
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { z } from 'zod';
	import { createQuery, createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { toast } from 'svelte-sonner';
	import { LoaderCircle, ShieldCheck, KeyRound, MonitorSmartphone, LogOut } from '@lucide/svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { authClient } from '#lib/auth-client.ts';
	import { rpc } from '#lib/rpc-client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { validatePassword } from '#lib/domain/password-policy.ts';
	import PasswordStrength from '#lib/features/auth/PasswordStrength.svelte';
	import States from '#lib/features/states/States.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Card } from '#lib/components/ui/card/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Switch } from '#lib/components/ui/switch/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const queryClient = useQueryClient();

	/* Profile: sveltekit-superforms (server action + client validation). */
	const profile = superForm(data.form, {
		validators: zod4Client(z.object({ name: z.string().trim().min(2).max(80) })),
		onUpdated: ({ form }) => {
			if (form.valid) {
				toast.success(m.profile_saved());
				invalidateAll();
			}
		}
	});
	const { form: profileForm, errors: profileErrors, enhance, submitting: profileSubmitting } = profile;

	/* Password change via Better Auth (server policy hook still applies). */
	let currentPassword = $state('');
	let newPassword = $state('');
	let passwordBusy = $state(false);
	let passwordError = $state('');
	async function changePassword(event: SubmitEvent) {
		event.preventDefault();
		passwordError = '';
		if (validatePassword(newPassword, { email: data.user.email, name: data.user.name }).length) {
			passwordError = m.password_hint();
			return;
		}
		passwordBusy = true;
		const res = await authClient.changePassword({
			currentPassword,
			newPassword,
			revokeOtherSessions: true
		});
		passwordBusy = false;
		if (res.error) {
			passwordError = res.error.message ?? m.error_generic();
			return;
		}
		currentPassword = '';
		newPassword = '';
		toast.success(m.password_changed());
		await invalidateAll();
	}

	async function revokeSession(id: string) {
		const res = await authClient.revokeSession({ token: id });
		if (res.error) toast.error(res.error.message ?? m.error_generic());
		else {
			toast.success(m.saved());
			await invalidateAll();
		}
	}

	/* Two-factor (Better Auth plugin): enable → TOTP URI + backup codes → verify. */
	let twoFactorPassword = $state('');
	let totpUri = $state('');
	let backupCodes = $state<string[]>([]);
	let totpCode = $state('');
	let twoFactorBusy = $state(false);
	async function enableTwoFactor() {
		twoFactorBusy = true;
		const res = await authClient.twoFactor.enable({ password: twoFactorPassword, method: 'totp' });
		twoFactorBusy = false;
		if (res.error) {
			toast.error(res.error.message ?? m.error_generic());
			return;
		}
		if (res.data.method !== 'totp') {
			toast.error(m.error_generic());
			return;
		}
		totpUri = res.data.totpURI;
		backupCodes = res.data.backupCodes;
	}
	async function verifyTwoFactor() {
		twoFactorBusy = true;
		const res = await authClient.twoFactor.verifyTotp({ code: totpCode });
		twoFactorBusy = false;
		if (res.error) {
			toast.error(res.error.message ?? m.error_generic());
			return;
		}
		toast.success(m.saved());
		totpUri = '';
		await invalidateAll();
	}
	async function disableTwoFactor() {
		twoFactorBusy = true;
		const res = await authClient.twoFactor.disable({ password: twoFactorPassword });
		twoFactorBusy = false;
		if (res.error) toast.error(res.error.message ?? m.error_generic());
		else {
			toast.success(m.saved());
			await invalidateAll();
		}
	}

	/* API keys (Better Auth apiKey plugin). */
	let keyName = $state('');
	let createdKey = $state('');
	const keysQuery = createQuery(() => ({
		queryKey: ['api-keys'],
		queryFn: async () => {
			const res = await authClient.apiKey.list();
			if (res.error) throw new Error(res.error.message ?? 'error');
			return res.data.apiKeys;
		}
	}));
	async function createKey() {
		const res = await authClient.apiKey.create({ name: keyName || 'default' });
		if (res.error) {
			toast.error(res.error.message ?? m.error_generic());
			return;
		}
		createdKey = res.data.key;
		keyName = '';
		await queryClient.invalidateQueries({ queryKey: ['api-keys'] });
	}
	async function deleteKey(id: string) {
		const res = await authClient.apiKey.delete({ keyId: id });
		if (res.error) toast.error(res.error.message ?? m.error_generic());
		else await queryClient.invalidateQueries({ queryKey: ['api-keys'] });
	}

	/* Notification preferences (oRPC). */
	const prefsQuery = createQuery(() => ({
		queryKey: ['notification-prefs'],
		enabled: Boolean(data.tenant),
		queryFn: () => rpc.notifications.preferences()
	}));
	const prefsMutation = createMutation(() => ({
		mutationFn: (input: { inAppEnabled: boolean; emailEnabled: boolean }) =>
			rpc.notifications.setPreferences(input),
		onSuccess: () => {
			toast.success(m.saved());
			queryClient.invalidateQueries({ queryKey: ['notification-prefs'] });
		},
		onError: () => toast.error(m.error_generic())
	}));

	/* Organization rename (owner only, enforced server-side). */
	let orgName = $state(data.tenant?.organizationName ?? '');
	let orgBusy = $state(false);
	async function renameOrg(event: SubmitEvent) {
		event.preventDefault();
		orgBusy = true;
		try {
			await rpc.org.rename({ name: orgName });
			toast.success(m.saved());
			await invalidateAll();
		} catch {
			toast.error(m.error_generic());
		} finally {
			orgBusy = false;
		}
	}

	async function logout() {
		await authClient.signOut();
		await goto('/', { invalidateAll: true });
	}
</script>

<div class="mx-auto max-w-2xl space-y-5">
	<header class="flex flex-wrap items-center justify-between gap-3">
		<div class="min-w-0">
			<h1 class="type-page-title">{m.account_settings()}</h1>
			<p class="truncate text-sm text-muted-foreground" dir="ltr">{data.user.email}</p>
		</div>
		<Button variant="ghost" onclick={logout}><LogOut /> {m.logout()}</Button>
	</header>

	<Card class="p-4 sm:p-5">
		<h2 class="font-bold">{m.profile()}</h2>
		<form method="POST" action="?/profile" use:enhance class="mt-4 space-y-3">
			<div class="space-y-1.5">
				<Label for="profile-name">{m.name()}</Label>
				<Input
					id="profile-name"
					name="name"
					bind:value={$profileForm.name}
					aria-invalid={$profileErrors.name ? 'true' : undefined}
					autocomplete="name"
				/>
				{#if $profileErrors.name}
					<p class="text-sm font-medium text-destructive" role="alert">{m.name_too_short()}</p>
				{/if}
			</div>
			<Button type="submit" disabled={$profileSubmitting} aria-busy={$profileSubmitting}>
				{#if $profileSubmitting}<LoaderCircle class="animate-spin motion-reduce:animate-none" /> {m.saving()}{:else}{m.save()}{/if}
			</Button>
		</form>
	</Card>

	<Card class="p-4 sm:p-5">
		<h2 class="font-bold">{m.change_password()}</h2>
		<form class="mt-4 space-y-3" onsubmit={changePassword}>
			<div class="space-y-1.5">
				<Label for="current-password">{m.current_password()}</Label>
				<Input id="current-password" type="password" dir="ltr" required bind:value={currentPassword} autocomplete="current-password" />
			</div>
			<div class="space-y-1.5">
				<Label for="new-password">{m.new_password()}</Label>
				<Input id="new-password" type="password" dir="ltr" required bind:value={newPassword} autocomplete="new-password" aria-invalid={passwordError ? 'true' : undefined} />
				<PasswordStrength password={newPassword} />
				{#if passwordError}
					<p class="text-sm font-medium text-destructive" role="alert">{passwordError}</p>
				{/if}
			</div>
			<Button type="submit" disabled={passwordBusy} aria-busy={passwordBusy}>
				{#if passwordBusy}<LoaderCircle class="animate-spin motion-reduce:animate-none" /> {m.saving()}{:else}{m.change_password()}{/if}
			</Button>
		</form>
	</Card>

	<Card class="p-4 sm:p-5">
		<h2 class="flex items-center gap-2 font-bold"><MonitorSmartphone class="size-5" /> {m.sessions()}</h2>
		{#if data.sessions.length}
			<ul class="mt-3 divide-y">
				{#each data.sessions as session (session.id)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-3">
						<span class="min-w-0 text-sm">
							<span class="block truncate font-medium" dir="ltr">{session.userAgent ?? '—'}</span>
							<span class="block type-label-md text-muted-foreground">
								{new Date(session.createdAt).toLocaleDateString()} · <bdi dir="ltr">{session.ipAddress ?? ''}</bdi>
							</span>
						</span>
						{#if session.current}
							<Badge variant="success">{m.this_device()}</Badge>
						{:else}
							<Button variant="outline" size="sm" onclick={() => revokeSession(session.id)}>{m.revoke()}</Button>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<States kind="empty" />
		{/if}
	</Card>

	<Card class="p-4 sm:p-5">
		<h2 class="flex items-center gap-2 font-bold">
			<ShieldCheck class="size-5" /> {m.two_factor()}
			{#if data.user.twoFactorEnabled}<Badge variant="success">{m.active()}</Badge>{/if}
		</h2>
		<div class="mt-4 space-y-3">
			<div class="space-y-1.5">
				<Label for="2fa-password">{m.current_password()}</Label>
				<Input id="2fa-password" type="password" dir="ltr" bind:value={twoFactorPassword} autocomplete="current-password" />
			</div>
			{#if totpUri}
				<p class="text-sm text-muted-foreground">{m.two_factor_hint()}</p>
				<p class="break-all rounded-xl bg-muted p-3 type-label-md" dir="ltr">{totpUri}</p>
				{#if backupCodes.length}
					<p class="text-sm font-semibold">{m.backup_codes()}</p>
					<p class="break-all rounded-xl bg-muted p-3 font-mono type-label-md" dir="ltr">{backupCodes.join(' · ')}</p>
				{/if}
				<div class="flex flex-wrap items-end gap-2">
					<div class="min-w-40 flex-1 space-y-1.5">
						<Label for="2fa-code">{m.two_factor_code()}</Label>
						<Input id="2fa-code" inputmode="numeric" dir="ltr" bind:value={totpCode} autocomplete="one-time-code" />
					</div>
					<Button disabled={twoFactorBusy || totpCode.length < 6} onclick={verifyTwoFactor}>{m.save()}</Button>
				</div>
			{:else if data.user.twoFactorEnabled}
				<Button variant="destructive" disabled={twoFactorBusy || !twoFactorPassword} onclick={disableTwoFactor}>
					{m.two_factor_disable()}
				</Button>
			{:else}
				<Button disabled={twoFactorBusy || !twoFactorPassword} onclick={enableTwoFactor}>
					{m.two_factor_enable()}
				</Button>
			{/if}
		</div>
	</Card>

	<Card class="p-4 sm:p-5">
		<h2 class="flex items-center gap-2 font-bold"><KeyRound class="size-5" /> {m.api_keys()}</h2>
		<div class="mt-4 flex flex-wrap items-end gap-2">
			<div class="min-w-48 flex-1 space-y-1.5">
				<Label for="key-name">{m.api_key_name()}</Label>
				<Input id="key-name" bind:value={keyName} maxlength={32} />
			</div>
			<Button onclick={createKey}>{m.api_key_create()}</Button>
		</div>
		{#if createdKey}
			<p class="mt-3 text-sm font-semibold">{m.api_key_once()}</p>
			<p class="mt-1 break-all rounded-xl bg-muted p-3 font-mono type-label-md" dir="ltr">{createdKey}</p>
		{/if}
		<div class="mt-3">
			{#if keysQuery.isPending}
				<States kind="loading" />
			{:else if keysQuery.isError}
				<States kind="error" onretry={() => keysQuery.refetch()} />
			{:else if !keysQuery.data?.length}
				<States kind="empty" />
			{:else}
				<ul class="divide-y">
					{#each keysQuery.data as key (key.id)}
						<li class="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
							<span class="min-w-0">
								<span class="block truncate font-medium">{key.name ?? '—'}</span>
								<span class="block type-label-md text-muted-foreground" dir="ltr">{key.start ?? ''}…</span>
							</span>
							<Button variant="outline" size="sm" onclick={() => deleteKey(key.id)}>{m.delete()}</Button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</Card>

	{#if data.tenant}
		<Card class="p-4 sm:p-5">
			<h2 class="font-bold">{m.notif_prefs()}</h2>
			{#if prefsQuery.isPending}
				<div class="mt-3"><States kind="loading" /></div>
			{:else if prefsQuery.isError}
				<States kind="error" onretry={() => prefsQuery.refetch()} />
			{:else if prefsQuery.data}
				<div class="mt-2">
					<Switch
						label={m.notif_in_app()}
						checked={prefsQuery.data.inAppEnabled}
						disabled={prefsMutation.isPending}
						onchange={(v) =>
							prefsMutation.mutate({ inAppEnabled: v, emailEnabled: prefsQuery.data.emailEnabled })}
					/>
					<Switch
						label={m.notif_email()}
						checked={prefsQuery.data.emailEnabled}
						disabled={prefsMutation.isPending}
						onchange={(v) =>
							prefsMutation.mutate({ inAppEnabled: prefsQuery.data.inAppEnabled, emailEnabled: v })}
					/>
				</div>
			{/if}
		</Card>

		{#if data.tenant.role === 'owner'}
			<Card class="p-4 sm:p-5">
				<h2 class="font-bold">{m.org_settings()}</h2>
				<form class="mt-4 flex flex-wrap items-end gap-2" onsubmit={renameOrg}>
					<div class="min-w-48 flex-1 space-y-1.5">
						<Label for="org-name">{m.org_rename()}</Label>
						<Input id="org-name" required bind:value={orgName} />
					</div>
					<Button type="submit" disabled={orgBusy} aria-busy={orgBusy}>
						{orgBusy ? m.saving() : m.save()}
					</Button>
				</form>
			</Card>
		{/if}
	{/if}
</div>
