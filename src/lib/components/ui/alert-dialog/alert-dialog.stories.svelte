<script module>
	import preview from '../../../../../.storybook/preview';
	import * as AlertDialog from './index.ts';

	const { Story } = preview.meta({
		title: 'UI/AlertDialog',
		component: AlertDialog.Root,
		tags: ['autodocs']
	});
</script>

<Story name="Default">
	<AlertDialog.Trigger>حذف العنصر</AlertDialog.Trigger><AlertDialog.Content><AlertDialog.Header><AlertDialog.Title>متأكد؟</AlertDialog.Title><AlertDialog.Description>الحذف لا يمكن التراجع عنه.</AlertDialog.Description></AlertDialog.Header><AlertDialog.Footer><AlertDialog.Cancel>إلغاء</AlertDialog.Cancel><AlertDialog.Action>حذف</AlertDialog.Action></AlertDialog.Footer></AlertDialog.Content>
</Story>

