<script module>
	import preview from '../../../../../.storybook/preview';
	import Skeleton from './skeleton.svelte';

	const { Story } = preview.meta({ title: 'UI/Skeleton', component: Skeleton, tags: ['autodocs'] });
</script>

<Story name="سطر تحميل" args={{ class: 'h-4 w-64' }} />
<Story name="بطاقة تحميل" args={{ class: 'h-32 w-80' }} />
