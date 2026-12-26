<script lang="ts">
	import { DataTable } from './index.ts';
	const data = [
		{ id: '1', title: 'حجز قاعة', amount: 4000 },
		{ id: '2', title: 'استشارة', amount: 550 },
		{ id: '3', title: 'جلسة متابعة', amount: 750 }
	];
</script>

<div class="w-[min(36rem,88vw)]">
	<DataTable
		{data}
		columns={[
			{ accessorKey: 'title', header: () => 'الخدمة' },
			{ accessorKey: 'amount', header: () => 'المبلغ (ج.م)' }
		]}
	/>
</div>
