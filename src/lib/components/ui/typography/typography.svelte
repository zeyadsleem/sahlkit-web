<script lang="ts">
	/**
	 * Typography is a styles pattern in shadcn-svelte (no registry item):
	 * prose classes for headings/paragraphs/lists using project tokens.
	 */
	import { cn } from '#lib/utils.ts';
	import type { Snippet } from 'svelte';
	let { class: cls, children }: { class?: string; children: Snippet } = $props();
</script>

<div
	class={cn(
		'text-start leading-relaxed text-foreground',
		'[&_h1]:font-display [&_h1]:text-4xl [&_h1]:font-extrabold [&_h1]:tracking-tight',
		'[&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold',
		'[&_h3]:mt-6 [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-bold',
		'[&_p]:mt-4 [&_p]:text-muted-foreground',
		'[&_a]:font-semibold [&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline',
		'[&_ul]:mt-4 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:ps-6',
		'[&_blockquote]:mt-4 [&_blockquote]:border-s-4 [&_blockquote]:border-primary/40 [&_blockquote]:ps-4 [&_blockquote]:text-muted-foreground',
		'[&_code]:rounded-md [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-sm',
		cls
	)}
>
	{@render children()}
</div>
