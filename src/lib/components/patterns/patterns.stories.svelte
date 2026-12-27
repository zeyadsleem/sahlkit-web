<script module lang="ts">
	import preview from '../../../../.storybook/preview';
	import ProductPanel from './ProductPanel.svelte';
	import AppointmentCard from './AppointmentCard.svelte';
	import StatusChip from './StatusChip.svelte';
	import ChatBubble from './ChatBubble.svelte';

	const { Story } = preview.meta({ title: 'Patterns/Signature', tags: ['autodocs'] });

	const arPanel = {
		title: 'لوحة عيادات نور لطب الأسنان',
		url: 'example.com/book/noor-clinic',
		kpis: [
			{ label: 'حجوزات اليوم', value: '14' },
			{ label: 'إيرادات اليوم', value: '11,400 ج.م' },
			{ label: 'نسبة الحضور', value: '94%' }
		],
		appointments: [
			{ name: 'نورهان طارق', detail: 'تنظيف وتلميع • د. سارة النجار', time: '11:30 ص', status: 'confirmed' as const },
			{ name: 'كريم عبد الرحمن', detail: 'كشف واستشارة • د. عمر فاروق', time: '12:30 م', status: 'pending' as const }
		],
		question: 'ممكن أحجز كشف مع د. سارة بكرة 5 مساءً؟',
		answer: 'أكيد! الموعد متاح غداً 5:00 م مع د. سارة النجار. تم تأكيد الحجز وإرسال التفاصيل على واتساب.',
		confirmation: 'تم حجز موعدك في عيادات نور لطب الأسنان — غداً 5:00 م'
	};
	const enPanel = {
		title: 'Noor Dental Clinics dashboard',
		url: 'example.com/book/noor-clinic',
		kpis: [
			{ label: "Today's bookings", value: '14' },
			{ label: "Today's revenue", value: 'EGP 11,400' },
			{ label: 'Attendance', value: '94%' }
		],
		appointments: [
			{ name: 'Nourhan Tarek', detail: 'Cleaning & polish • Dr. Sara El-Naggar', time: '11:30 AM', status: 'confirmed' as const, statusLabel: 'Confirmed' },
			{ name: 'Karim Abdelrahman', detail: 'Consultation • Dr. Omar Farouk', time: '12:30 PM', status: 'pending' as const, statusLabel: 'Pending' }
		],
		question: 'Can I book a consultation with Dr. Sara tomorrow at 5 PM?',
		answer: 'Of course! Tomorrow 5:00 PM with Dr. Sara El-Naggar is available. Booked — details sent on WhatsApp.',
		confirmation: 'Your appointment at Noor Dental Clinics is booked — tomorrow 5:00 PM'
	};
</script>

{#snippet panel(data: typeof arPanel, locale: 'ar' | 'en')}
	<div class="w-[min(56rem,calc(100vw-2rem))]"><ProductPanel {...data} {locale} /></div>
{/snippet}

<Story name="ProductPanel Arabic Light">{@render panel(arPanel, 'ar')}</Story>
<Story name="ProductPanel Arabic Dark">
	<div class="dark rounded-lg bg-background p-4 text-foreground">{@render panel(arPanel, 'ar')}</div>
</Story>
<Story name="ProductPanel English Light">
	<div dir="ltr" lang="en">{@render panel(enPanel, 'en')}</div>
</Story>
<Story name="ProductPanel English Dark">
	<div dir="ltr" lang="en" class="dark rounded-lg bg-background p-4 text-foreground">{@render panel(enPanel, 'en')}</div>
</Story>

<Story name="AppointmentCard Arabic">
	<div class="flex w-[min(28rem,calc(100vw-2rem))] flex-col gap-3">
		<AppointmentCard name="نورهان طارق" detail="تنظيف وتلميع • د. سارة النجار" time="11:30 ص" status="confirmed" />
		<AppointmentCard name="كريم عبد الرحمن" detail="كشف واستشارة • د. عمر فاروق" time="12:30 م" status="pending" />
	</div>
</Story>
<Story name="AppointmentCard English Dark">
	<div dir="ltr" lang="en" class="dark w-[min(28rem,calc(100vw-2rem))] rounded-lg bg-background p-4 text-foreground">
		<AppointmentCard name="Nourhan Tarek" detail="Cleaning & polish • Dr. Sara El-Naggar" time="11:30 AM" status="confirmed" locale="en" />
	</div>
</Story>

<Story name="StatusChip Arabic">
	<div class="flex flex-wrap gap-2">
		<StatusChip status="confirmed" /><StatusChip status="pending" /><StatusChip status="completed" />
		<StatusChip status="cancelled" /><StatusChip status="no_show" />
	</div>
</Story>
<Story name="StatusChip English Dark">
	<div dir="ltr" lang="en" class="dark flex flex-wrap gap-2 rounded-lg bg-background p-4 text-foreground">
		<StatusChip status="confirmed" locale="en" /><StatusChip status="pending" locale="en" />
		<StatusChip status="completed" locale="en" /><StatusChip status="cancelled" locale="en" />
		<StatusChip status="no_show" locale="en" />
	</div>
</Story>

<Story name="ChatBubble Arabic">
	<div class="flex w-[min(28rem,calc(100vw-2rem))] flex-col gap-3">
		<ChatBubble from="customer" text="ممكن أحجز كشف مع د. سارة بكرة 5 مساءً؟" />
		<ChatBubble from="assistant" text="أكيد! الموعد متاح غداً 5:00 م. تم تأكيد الحجز." />
		<ChatBubble from="whatsapp" text="تم حجز موعدك — غداً 5:00 م" />
	</div>
</Story>
<Story name="ChatBubble English Dark">
	<div dir="ltr" lang="en" class="dark flex w-[min(28rem,calc(100vw-2rem))] flex-col gap-3 rounded-lg bg-background p-4 text-foreground">
		<ChatBubble from="customer" text="Can I book tomorrow at 5 PM?" />
		<ChatBubble from="assistant" locale="en" text="Of course — tomorrow 5:00 PM is available. Booked!" />
		<ChatBubble from="whatsapp" locale="en" text="Your appointment is booked — tomorrow 5:00 PM" />
	</div>
</Story>

<Story name="Matrix English Light">
	<div dir="ltr" lang="en" class="flex w-[min(28rem,calc(100vw-2rem))] flex-col gap-3">
		<AppointmentCard name="Nourhan Tarek" detail="Cleaning & polish • Dr. Sara El-Naggar" time="11:30 AM" status="pending" locale="en" />
		<AppointmentCard name="Karim Abdelrahman" detail="Consultation • Dr. Omar Farouk" time="12:30 PM" status="no_show" locale="en" />
		<div class="flex flex-wrap gap-2">
			<StatusChip status="confirmed" locale="en" /><StatusChip status="pending" locale="en" />
			<StatusChip status="completed" locale="en" /><StatusChip status="cancelled" locale="en" />
			<StatusChip status="no_show" locale="en" />
		</div>
		<ChatBubble from="customer" locale="en" text="Can I book tomorrow at 5 PM?" />
		<ChatBubble from="assistant" locale="en" text="Of course — tomorrow 5:00 PM is available. Booked!" />
		<ChatBubble from="whatsapp" locale="en" text="Your appointment is booked — tomorrow 5:00 PM" />
	</div>
</Story>

<Story name="Matrix Arabic Dark">
	<div dir="rtl" lang="ar" class="dark flex w-[min(28rem,calc(100vw-2rem))] flex-col gap-3 rounded-lg bg-background p-4 text-foreground">
		<AppointmentCard name="نورهان طارق" detail="تنظيف وتلميع • د. سارة النجار" time="11:30 ص" status="pending" locale="ar" />
		<div class="flex flex-wrap gap-2">
			<StatusChip status="confirmed" locale="ar" /><StatusChip status="pending" locale="ar" />
			<StatusChip status="completed" locale="ar" /><StatusChip status="cancelled" locale="ar" />
			<StatusChip status="no_show" locale="ar" />
		</div>
		<ChatBubble from="customer" locale="ar" text="ممكن أحجز بكرة 5 مساءً؟" />
		<ChatBubble from="assistant" locale="ar" text="أكيد! الموعد متاح غداً 5:00 م. تم تأكيد الحجز." />
		<ChatBubble from="whatsapp" locale="ar" text="تم حجز موعدك — غداً 5:00 م" />
	</div>
</Story>
