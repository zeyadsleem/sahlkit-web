<script module>
	import preview from '../../../../../.storybook/preview';
	import Dialog from './dialog.svelte';
	const { Story } = preview.meta({ title: 'UI/Dialog', component: Dialog, tags: ['autodocs'] });
</script>

<script>
	import DialogTrigger from './dialog-trigger.svelte';
	import DialogBackdrop from './dialog-backdrop.svelte';
	import DialogContent from './dialog-content.svelte';
	import DialogTitle from './dialog-title.svelte';
	import DialogDescription from './dialog-description.svelte';
	import DialogClose from './dialog-close.svelte';
</script>

<Story name="Default">
	<Dialog>
		<DialogTrigger>افتح الحوار</DialogTrigger>
		<DialogBackdrop />
		<DialogContent>
			<DialogTitle>تفاصيل الحجز</DialogTitle>
			<DialogDescription>راجع الموعد قبل التأكيد.</DialogDescription>
			<DialogClose variant="default" size="default">تم</DialogClose>
		</DialogContent>
	</Dialog>
</Story>
