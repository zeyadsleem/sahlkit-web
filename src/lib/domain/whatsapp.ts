/**
 * WhatsApp wa.me deep links — pure domain. No WhatsApp Business account,
 * no bulk sending, no spam: a human taps the link and sends. Templates are
 * bilingual; the once-per-day reminder claim lives in services/whatsapp.ts.
 */
export type Locale = 'ar' | 'en';

/** Normalize an Egyptian/international phone to wa.me digits (no +/spaces). */
export function normalizePhone(raw: string): string | null {
	let digits = raw.replace(/[^\d]/g, '');
	if (digits.startsWith('00')) digits = digits.slice(2);
	// Egyptian local 01xxxxxxxxx → 201xxxxxxxxx
	if (/^01[0125]\d{8}$/.test(digits)) digits = `20${digits.slice(1)}`;
	if (digits.length < 10 || digits.length > 15) return null;
	return digits;
}

export function whatsappLink(phone: string, message: string): string | null {
	const digits = normalizePhone(phone);
	if (!digits) return null;
	return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface TemplateVars {
	name?: string;
	org?: string;
	when?: string;
	service?: string;
	amount?: string;
	reference?: string;
	order?: string;
}

const templates = {
	booking_confirmed: {
		ar: (v: TemplateVars) =>
			`أهلًا ${v.name ?? ''}، حجزك عند ${v.org ?? ''} اتأكد${v.service ? ` (${v.service})` : ''} يوم ${v.when ?? ''}. لو محتاج تغيّر الميعاد رد علينا هنا.`,
		en: (v: TemplateVars) =>
			`Hi ${v.name ?? ''}, your booking at ${v.org ?? ''} is confirmed${v.service ? ` (${v.service})` : ''} on ${v.when ?? ''}. Reply here to reschedule.`
	},
	booking_reminder: {
		ar: (v: TemplateVars) =>
			`أهلًا ${v.name ?? ''}، بنفكرك بميعادك عند ${v.org ?? ''} يوم ${v.when ?? ''}. مستنيينك!`,
		en: (v: TemplateVars) =>
			`Hi ${v.name ?? ''}, a reminder about your appointment at ${v.org ?? ''} on ${v.when ?? ''}. See you soon!`
	},
	booking_cancelled: {
		ar: (v: TemplateVars) =>
			`أهلًا ${v.name ?? ''}، حجزك عند ${v.org ?? ''} يوم ${v.when ?? ''} اتلغى. تقدر تحجز ميعاد جديد في أي وقت.`,
		en: (v: TemplateVars) =>
			`Hi ${v.name ?? ''}, your booking at ${v.org ?? ''} on ${v.when ?? ''} was cancelled. You can rebook anytime.`
	},
	order_received: {
		ar: (v: TemplateVars) =>
			`أهلًا ${v.name ?? ''}، استلمنا طلبك ${v.order ?? ''} من ${v.org ?? ''} بإجمالي ${v.amount ?? ''}. هنأكد معاك قريب.`,
		en: (v: TemplateVars) =>
			`Hi ${v.name ?? ''}, we received your order ${v.order ?? ''} from ${v.org ?? ''} totalling ${v.amount ?? ''}. We will confirm shortly.`
	},
	payment_instructions: {
		ar: (v: TemplateVars) =>
			`أهلًا ${v.name ?? ''}، لتفعيل اشتراكك حوّل ${v.amount ?? ''} بالظبط عبر InstaPay/المحفظة واكتب الكود ${v.reference ?? ''} في الوصف، وبعدين ابعتلنا صورة الإثبات هنا. التفعيل بعد مراجعة بشرية.`,
		en: (v: TemplateVars) =>
			`Hi ${v.name ?? ''}, to activate, transfer exactly ${v.amount ?? ''} via InstaPay/wallet with code ${v.reference ?? ''} in the description, then send the proof here. Activation follows human review.`
	},
	payment_approved: {
		ar: (v: TemplateVars) =>
			`أهلًا ${v.name ?? ''}، دفعتك (${v.reference ?? ''}) اتأكدت واشتراكك عند ${v.org ?? ''} بقى مفعّل. شكرًا ليك!`,
		en: (v: TemplateVars) =>
			`Hi ${v.name ?? ''}, your payment (${v.reference ?? ''}) is confirmed and your ${v.org ?? ''} subscription is active. Thank you!`
	}
} as const;

export type WhatsappTemplate = keyof typeof templates;
export const whatsappTemplates = Object.keys(templates) as WhatsappTemplate[];

export function renderWhatsappTemplate(
	template: WhatsappTemplate,
	locale: Locale,
	vars: TemplateVars
): string {
	return templates[template][locale](vars).replace(/\s+/g, ' ').trim();
}

export function whatsappTemplateLink(
	phone: string,
	template: WhatsappTemplate,
	locale: Locale,
	vars: TemplateVars
): string | null {
	return whatsappLink(phone, renderWhatsappTemplate(template, locale, vars));
}
