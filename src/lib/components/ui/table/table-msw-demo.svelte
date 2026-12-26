<script lang="ts">
	import { onMount } from 'svelte';
	import { Alert } from '../alert/index.ts';
	import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from './index.ts';

	/**
	 * Story-only demo: fetches the real oRPC endpoint; in Storybook MSW
	 * intercepts it (see .storybook/preview.ts), in tests the same handlers
	 * run via msw/node. Not imported by the app.
	 */
	type Item = { id: string; title: string; status: string; version: number };
	let items = $state<Item[] | null>(null);
	let failed = $state(false);

	onMount(async () => {
		try {
			const res = await fetch('/api/rpc/items/list', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ json: null })
			});
			if (!res.ok) throw new Error(String(res.status));
			items = ((await res.json()) as { json: { items: Item[] } }).json.items;
		} catch {
			failed = true;
		}
	});
</script>

{#if failed}
	<Alert variant="destructive" title="فشل التحميل"><p>الطلب فشل — جرّب قصة الخطأ أو راجع MSW.</p></Alert>
{:else if items === null}
	<Alert variant="info" title="جارٍ التحميل"><p>بنطلب العناصر من الشبكة (MSW بيرد في Storybook).</p></Alert>
{:else}
	<Table>
		<TableCaption>عناصر جاية من MSW عند حدود الشبكة</TableCaption>
		<TableHeader>
			<TableRow><TableHead>العنوان</TableHead><TableHead>الحالة</TableHead><TableHead align="end">الإصدار</TableHead></TableRow>
		</TableHeader>
		<TableBody>
			{#each items as item (item.id)}
				<TableRow>
					<TableCell>{item.title}</TableCell>
					<TableCell>{item.status}</TableCell>
					<TableCell align="end">{item.version}</TableCell>
				</TableRow>
			{/each}
		</TableBody>
	</Table>
{/if}
