<script lang="ts">
	import IdentityPreview from '$lib/features/identity/IdentityPreview.svelte';
	import { m } from '#lib/paraglide/messages.js';
</script>

<svelte:head>
	<title>{m.identity_page_title()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="mx-auto w-full max-w-6xl px-4 py-8">
	<IdentityPreview />
</main>
