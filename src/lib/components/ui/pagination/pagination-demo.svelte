<script lang="ts">
	import * as Pagination from './index.ts';
	let page = $state(2);
</script>

<Pagination.Root aria-label="ترقيم الصفحات" count={50} perPage={10} bind:page>
	{#snippet children({ pages })}
		<Pagination.Content>
			<Pagination.Item><Pagination.Previous /></Pagination.Item>
			{#each pages as p (p.key)}
				{#if p.type === 'ellipsis'}
					<Pagination.Item><Pagination.Ellipsis /></Pagination.Item>
				{:else}
					<Pagination.Item>
						<Pagination.Link page={p} isActive={p.value === page}>{p.value}</Pagination.Link>
					</Pagination.Item>
				{/if}
			{/each}
			<Pagination.Item><Pagination.Next /></Pagination.Item>
		</Pagination.Content>
	{/snippet}
</Pagination.Root>
