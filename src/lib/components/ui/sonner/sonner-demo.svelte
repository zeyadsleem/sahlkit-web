<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { Toaster } from './index.ts';
	import { Button } from '../button/index.ts';
</script>

<Button onclick={() => toast.success('تم تأكيد الحجز')}>إظهار إشعار</Button>
<Toaster richColors position="top-center" dir="rtl" />
