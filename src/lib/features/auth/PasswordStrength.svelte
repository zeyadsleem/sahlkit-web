<script lang="ts">
	import { passwordStrength } from '#lib/domain/password-policy.ts';
	import { m } from '#lib/paraglide/messages.js';
	let { password }: { password: string } = $props();
	const score = $derived(passwordStrength(password));
	const label = $derived(
		score <= 1 ? m.password_weak() : score === 2 ? m.password_fair() : score === 3 ? m.password_good() : m.password_strong()
	);
</script>

{#if password}
	<div class="space-y-1" aria-live="polite">
		<div class="flex gap-1" dir="ltr">
			{#each [1, 2, 3, 4] as i}
				<span class="h-1.5 flex-1 rounded-full {i <= score ? (score <= 1 ? 'bg-red-500' : score === 2 ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-muted'}"></span>
			{/each}
		</div>
		<p class="type-label-md text-muted-foreground">{label} · {m.password_hint()}</p>
	</div>
{/if}
