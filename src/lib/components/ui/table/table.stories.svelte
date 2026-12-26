<script module>
	import preview from '../../../../../.storybook/preview';
	import Table from './table.svelte';
	import { TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from './index.ts';
	import { Badge } from '../badge/index.ts';
	import TableMswDemo from './table-msw-demo.svelte';

	const { Story } = preview.meta({ title: 'UI/Table', component: Table, tags: ['autodocs'] });
	const rows = [
		{ name: 'حجز قاعة', status: 'مؤكد', amount: '٤٠٠٠ ج.م' },
		{ name: 'استشارة', status: 'مسودة', amount: '٥٥٠ ج.م' },
		{ name: 'جلسة متابعة', status: 'مؤكد', amount: '٧٥٠ ج.م' }
	];
</script>

<Story name="Default">
	<TableCaption>أحدث الحجوزات</TableCaption>
	<TableHeader>
		<TableRow><TableHead>الخدمة</TableHead><TableHead>الحالة</TableHead><TableHead align="end">المبلغ</TableHead></TableRow>
	</TableHeader>
	<TableBody>
		{#each rows as row (row.name)}
			<TableRow>
				<TableCell class="font-semibold">{row.name}</TableCell>
				<TableCell><Badge variant={row.status === 'مؤكد' ? 'success' : 'secondary'}>{row.status}</Badge></TableCell>
				<TableCell align="end">{row.amount}</TableCell>
			</TableRow>
		{/each}
	</TableBody>
	<TableFooter>
		<TableRow><TableCell>الإجمالي</TableCell><TableCell></TableCell><TableCell align="end">٥٣٠٠ ج.م</TableCell></TableRow>
	</TableFooter>
</Story>

<Story name="SelectedRow">
	<TableHeader><TableRow><TableHead>الخدمة</TableHead><TableHead align="end">المبلغ</TableHead></TableRow></TableHeader>
	<TableBody>
		<TableRow selected><TableCell>صف محدد</TableCell><TableCell align="end">٤٠٠٠ ج.م</TableCell></TableRow>
		<TableRow><TableCell>صف عادي</TableCell><TableCell align="end">٥٥٠ ج.م</TableCell></TableRow>
	</TableBody>
</Story>

<Story name="Empty">
	<TableHeader><TableRow><TableHead>الخدمة</TableHead><TableHead>الحالة</TableHead></TableRow></TableHeader>
	<TableBody>
		<TableRow><TableCell class="py-8 text-center text-muted-foreground">لا توجد عناصر بعد</TableCell><TableCell></TableCell></TableRow>
	</TableBody>
</Story>

<Story name="Dark" args={{ class: 'dark bg-background text-foreground' }}>
	<TableHeader><TableRow><TableHead>الخدمة</TableHead><TableHead align="end">المبلغ</TableHead></TableRow></TableHeader>
	<TableBody>
		<TableRow><TableCell>حجز قاعة</TableCell><TableCell align="end">٤٠٠٠ ج.م</TableCell></TableRow>
	</TableBody>
</Story>

<Story name="MswItems">
	<TableCaption>بيانات من MSW</TableCaption>
	<TableBody>
		<TableRow><TableCell><TableMswDemo /></TableCell></TableRow>
	</TableBody>
</Story>
