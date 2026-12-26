<script lang="ts">
	import { Calendar } from './index.ts';
	import type { DateValue } from '@internationalized/date';
	let value = $state<DateValue | undefined>(undefined);
</script>

<Calendar type="single" locale="ar-EG" bind:value class="rounded-2xl border" />
