<script lang="ts" generics="TData extends { id: string }">
	/**
	 * Data Table is a docs pattern in shadcn-svelte (no registry item):
	 * TanStack Table (sorting/filter/pagination state) rendered with our
	 * Table primitives. Never hand-roll table state (AGENTS.md).
	 */
	import {
		createTable,
		FlexRender,
		tableFeatures,
		columnFilteringFeature,
		globalFilteringFeature,
		rowSortingFeature,
		rowPaginationFeature,
		createFilteredRowModel,
		createSortedRowModel,
		createPaginatedRowModel,
		filterFns,
		sortFns,
		type ColumnDef
	} from '@tanstack/svelte-table';
	import { ArrowDown, ArrowUp, ChevronsUpDown } from '@lucide/svelte';
	import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../table/index.ts';
	import { Button } from '../button/index.ts';
	import { Input } from '../input/index.ts';

	const features = tableFeatures({
		columnFilteringFeature,
		globalFilteringFeature,
		rowSortingFeature,
		rowPaginationFeature,
		filteredRowModel: createFilteredRowModel(),
		sortedRowModel: createSortedRowModel(),
		paginatedRowModel: createPaginatedRowModel(),
		filterFns,
		sortFns
	});

	let {
		data,
		columns,
		searchPlaceholder = 'ابحث…',
		emptyText = 'لا توجد نتائج'
	}: {
		data: TData[];
		columns: ColumnDef<typeof features, TData>[];
		searchPlaceholder?: string;
		emptyText?: string;
	} = $props();

	const table = createTable({
		features,
		get columns() {
			return columns;
		},
		get data() {
			return data;
		},
		getRowId: (row) => row.id,
		initialState: { pagination: { pageIndex: 0, pageSize: 10 } }
	});
</script>

<div class="w-full min-w-0 space-y-3">
	<Input
		placeholder={searchPlaceholder}
		class="max-w-sm"
		oninput={(e: Event & { currentTarget: HTMLInputElement }) =>
			table.setGlobalFilter(e.currentTarget.value || undefined)}
	/>
	<Table>
		<TableHeader>
			{#each table.getHeaderGroups() as group (group.id)}
				<TableRow>
					{#each group.headers as header (header.id)}
						<TableHead>
							{#if header.column.getCanSort()}
								<button
									type="button"
									class="inline-flex min-h-11 cursor-pointer items-center gap-1"
									onclick={header.column.getToggleSortingHandler()}
								>
									<FlexRender {header} />
									{#if header.column.getIsSorted() === 'asc'}<ArrowUp class="size-4" />
									{:else if header.column.getIsSorted() === 'desc'}<ArrowDown class="size-4" />
									{:else}<ChevronsUpDown class="size-4 opacity-50" />{/if}
								</button>
							{:else}
								<FlexRender {header} />
							{/if}
						</TableHead>
					{/each}
				</TableRow>
			{/each}
		</TableHeader>
		<TableBody>
			{#each table.getRowModel().rows as row (row.id)}
				<TableRow>
					{#each row.getAllCells() as cell (cell.id)}
						<TableCell><FlexRender {cell} /></TableCell>
					{/each}
				</TableRow>
			{:else}
				<TableRow>
					<TableCell class="py-8 text-center text-muted-foreground">{emptyText}</TableCell>
				</TableRow>
			{/each}
		</TableBody>
	</Table>
	<div class="flex flex-wrap items-center justify-between gap-2 text-sm">
		<span class="text-muted-foreground">
			صفحة {table.atoms.pagination.get().pageIndex + 1} من {table.getPageCount()}
		</span>
		<div class="flex gap-2">
			<Button
				variant="outline"
				size="sm"
				disabled={!table.getCanPreviousPage()}
				onclick={() => table.previousPage()}>السابق</Button
			>
			<Button
				variant="outline"
				size="sm"
				disabled={!table.getCanNextPage()}
				onclick={() => table.nextPage()}>التالي</Button
			>
		</div>
	</div>
</div>
