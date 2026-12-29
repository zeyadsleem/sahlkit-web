<script module>
	import preview from '../../../../../.storybook/preview';
	import AlertDialog from './alert-dialog.svelte';
	const { Story } = preview.meta({ title: 'UI/AlertDialog', component: AlertDialog, tags: ['autodocs'] });
</script>

<script>
	import AlertDialogTrigger from './alert-dialog-trigger.svelte';
	import AlertDialogBackdrop from './alert-dialog-backdrop.svelte';
	import AlertDialogContent from './alert-dialog-content.svelte';
	import AlertDialogTitle from './alert-dialog-title.svelte';
	import AlertDialogDescription from './alert-dialog-description.svelte';
	import AlertDialogClose from './alert-dialog-close.svelte';
</script>

<Story name="Default">
	<AlertDialog>
		<AlertDialogTrigger variant="destructive" size="default">حذف العضو</AlertDialogTrigger>
		<AlertDialogBackdrop />
		<AlertDialogContent>
			<AlertDialogTitle>حذف هذا العضو؟</AlertDialogTitle>
			<AlertDialogDescription>سيفقد الوصول إلى المنظمة فورًا.</AlertDialogDescription>
			<div class="flex flex-wrap gap-2">
				<AlertDialogClose>إلغاء</AlertDialogClose>
				<AlertDialogClose variant="destructive" value="confirm">حذف</AlertDialogClose>
			</div>
		</AlertDialogContent>
	</AlertDialog>
</Story>
