<script lang="ts">
	import * as MessageScroller from './index.ts';
</script>

<MessageScroller.Provider>
	<MessageScroller.Root class="h-48 w-72 max-w-full rounded-2xl border">
		<MessageScroller.Viewport>
			<MessageScroller.Content>
				<p class="p-4">رسالة أولى</p>
				<p class="p-4">رسالة ثانية</p>
				<p class="p-4">رسالة ثالثة</p>
			</MessageScroller.Content>
		</MessageScroller.Viewport>
	</MessageScroller.Root>
</MessageScroller.Provider>
