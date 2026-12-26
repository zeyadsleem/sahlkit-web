import { and, asc, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { createEmailAdapter, type EmailAdapter } from '../adapters/email';
import { toEffect } from './tenant';

/**
 * Outbox drainer (notifications layer 3). Every row is claimed atomically:
 * one conditional UPDATE flips pending/failed → sending with a lease token;
 * only the claim winner sends, and only it may settle the row (token in the
 * WHERE). Stuck `sending` rows recover when their lease expires. Retries are
 * bounded (5 attempts, exponential backoff) then `dead`. Payloads are cleared
 * on settle so invite tokens do not linger at rest.
 */
export interface DrainResult {
	claimed: number;
	sent: number;
	skippedLog: number;
	retried: number;
	dead: number;
}

const MAX_ATTEMPTS = 5;
const LEASE_MS = 60_000;

async function renderEmail(
	db: Db,
	row: typeof s.outbox.$inferSelect
): Promise<{ to: string; subject: string; html: string } | null> {
	const payload = JSON.parse(row.payloadJson) as Record<string, string | null>;
	const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	if (row.type === 'email.welcome' && payload.userId) {
		const users = await db
			.select({ email: s.user.email, name: s.user.name })
			.from(s.user)
			.where(eq(s.user.id, payload.userId))
			.limit(1);
		if (!users[0]) return null;
		return {
			to: users[0].email,
			subject: 'SahlKit — أهلًا بيك / Welcome',
			html: `<p>أهلًا ${esc(users[0].name)}، منظمتك «${esc(payload.organizationName ?? '')}» جاهزة.</p><p>Welcome to SahlKit — your organization is ready.</p>`
		};
	}
	if (row.type === 'email.invite' && payload.to && payload.token) {
		const link = `${payload.baseUrl ?? ''}/invite/${payload.token}`;
		return {
			to: payload.to,
			subject: 'SahlKit — دعوة انضمام / You are invited',
			html: `<p>اتدعيت تنضم لمنظمة «${esc(payload.organizationName ?? '')}» بدور ${esc(payload.role ?? 'member')}.</p><p><a href="${esc(link)}">${esc(link)}</a></p><p>الرابط صالح 7 أيام. / This link is valid for 7 days.</p>`
		};
	}
	if (row.type === 'email.notification' && payload.to) {
		return {
			to: payload.to,
			subject: payload.subject ?? 'SahlKit',
			html: `<p>${esc(payload.body ?? '')}</p>${payload.href ? `<p><a href="${esc(payload.href)}">${esc(payload.href)}</a></p>` : ''}`
		};
	}
	return null;
}

export async function drainOutboxImpl(
	db: Db,
	env: { EMAIL_MODE?: string; RESEND_API_KEY?: string; EMAIL_FROM?: string },
	adapter: EmailAdapter = createEmailAdapter(env),
	limit = 20
): Promise<DrainResult> {
	const result: DrainResult = { claimed: 0, sent: 0, skippedLog: 0, retried: 0, dead: 0 };
	const now = new Date();
	const candidates = await db
		.select({ id: s.outbox.id })
		.from(s.outbox)
		.where(
			and(
				inArray(s.outbox.status, ['pending', 'failed', 'sending']),
				or(isNull(s.outbox.nextAttemptAt), lte(s.outbox.nextAttemptAt, now)),
				or(isNull(s.outbox.leaseUntil), lte(s.outbox.leaseUntil, now))
			)
		)
		.orderBy(asc(s.outbox.createdAt))
		.limit(limit);

	for (const { id } of candidates) {
		const leaseToken = crypto.randomUUID();
		const claimed = await db
			.update(s.outbox)
			.set({
				status: 'sending',
				leaseToken,
				leaseUntil: new Date(Date.now() + LEASE_MS),
				attempts: sql`${s.outbox.attempts} + 1`
			})
			.where(
				and(
					eq(s.outbox.id, id),
					inArray(s.outbox.status, ['pending', 'failed', 'sending']),
					or(isNull(s.outbox.leaseUntil), lte(s.outbox.leaseUntil, new Date()))
				)
			)
			.returning();
		const row = claimed[0];
		if (!row) continue; // another drainer won this row
		result.claimed += 1;

		const settle = (values: Partial<typeof s.outbox.$inferInsert>) =>
			db
				.update(s.outbox)
				.set({ leaseToken: null, leaseUntil: null, ...values })
				.where(and(eq(s.outbox.id, id), eq(s.outbox.leaseToken, leaseToken)));

		try {
			if (row.type.startsWith('whatsapp.')) {
				// wa.me has no server send: the link was prepared for a human
				// tap. Settle honestly as skipped (never claimed delivered);
				// the once-per-day claim lives in services/whatsapp.ts.
				await settle({
					status: 'skipped',
					lastError: 'whatsapp wa.me link prepared for human send',
					payloadJson: '{}'
				});
				result.skippedLog += 1;
				continue;
			}
			const email = await renderEmail(db, row);
			if (!email) {
				await settle({ status: 'dead', lastError: 'unrenderable payload', payloadJson: '{}' });
				result.dead += 1;
				continue;
			}
			const sent = await adapter.send(email);
			if (sent.delivered) {
				await settle({
					status: 'sent',
					sentAt: new Date(),
					lastError: null,
					payloadJson: '{}'
				});
				result.sent += 1;
			} else if (sent.driver === 'log') {
				// Declared degraded mode: no email provider configured. Recorded
				// honestly as skipped, never claimed as delivered.
				await settle({
					status: 'skipped',
					lastError: sent.reason ?? 'EMAIL_MODE=log',
					payloadJson: '{}'
				});
				result.skippedLog += 1;
			} else if (row.attempts >= MAX_ATTEMPTS) {
				await settle({
					status: 'dead',
					lastError: sent.reason ?? 'send failed',
					payloadJson: '{}'
				});
				result.dead += 1;
			} else {
				const backoffMs = Math.min(60 * 60_000, 30_000 * 2 ** row.attempts);
				await settle({
					status: 'failed',
					lastError: sent.reason ?? 'send failed',
					nextAttemptAt: new Date(Date.now() + backoffMs)
				});
				result.retried += 1;
			}
		} catch (err) {
			const backoffMs = Math.min(60 * 60_000, 30_000 * 2 ** row.attempts);
			await settle({
				status: row.attempts >= MAX_ATTEMPTS ? 'dead' : 'failed',
				lastError: err instanceof Error ? err.message : 'unknown error',
				nextAttemptAt: new Date(Date.now() + backoffMs)
			});
			if (row.attempts >= MAX_ATTEMPTS) result.dead += 1;
			else result.retried += 1;
		}
	}
	return result;
}

export const drainOutbox = (
	db: Db,
	env: { EMAIL_MODE?: string; RESEND_API_KEY?: string; EMAIL_FROM?: string }
) => toEffect(() => drainOutboxImpl(db, env));
