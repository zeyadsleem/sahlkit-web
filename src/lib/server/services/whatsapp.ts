import { Effect } from 'effect';
import type { Db } from '../db';
import * as s from '../db/schema';
import { dayKeyInTimezone } from '../../domain/time-slots';
import {
	normalizePhone,
	renderWhatsappTemplate,
	whatsappLink,
	type Locale,
	type TemplateVars,
	type WhatsappTemplate
} from '../../domain/whatsapp';
import { InvalidError } from '../../domain/errors';
import { requirePermission, toEffect, type Tenant } from './tenant';

/**
 * WhatsApp reminders: wa.me link a human taps (no bulk/API sending), with a
 * once-per-day claim per phone+kind+tenant-day. The claim is the INSERT
 * itself against reminder_claim_uq — two simultaneous reminder requests:
 * exactly one wins the link, the other gets claimed=false (no duplicate
 * nagging, lesson from Mawid follow-ups).
 */
export interface ReminderResult {
	claimed: boolean;
	dayKey: string;
	message: string;
	link: string | null;
}

async function claimReminderImpl(
	db: Db,
	tenant: Tenant,
	input: {
		phone: string;
		template: WhatsappTemplate;
		locale: Locale;
		vars: TemplateVars;
		timezone?: string;
		now?: Date;
	}
): Promise<ReminderResult> {
	requirePermission(tenant, 'crm:write');
	const phone = normalizePhone(input.phone);
	if (!phone) throw new InvalidError('invalid phone number');
	const timezone = input.timezone ?? 'Africa/Cairo';
	const dayKey = dayKeyInTimezone(input.now ?? new Date(), timezone);
	const message = renderWhatsappTemplate(input.template, input.locale, {
		org: tenant.organizationName,
		...input.vars
	});
	try {
		await db.insert(s.reminderClaim).values({
			id: crypto.randomUUID(),
			organizationId: tenant.organizationId,
			phone,
			kind: input.template,
			dayKey,
			createdAt: new Date()
		});
	} catch {
		// Unique claim already held today — return no link so UI cannot resend.
		return { claimed: false, dayKey, message, link: null };
	}
	return { claimed: true, dayKey, message, link: whatsappLink(phone, message) };
}

export const claimWhatsappReminder = (
	db: Db,
	tenant: Tenant,
	input: Parameters<typeof claimReminderImpl>[2]
) =>
	Effect.gen(function* () {
		yield* Effect.try({
			try: () => requirePermission(tenant, 'crm:write'),
			catch: (err) => err as never
		});
		return yield* toEffect(() => claimReminderImpl(db, tenant, input));
	});
