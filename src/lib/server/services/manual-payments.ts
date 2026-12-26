/**
 * Full manual payment flow (InstaPay/wallet/cash) — core, not an example:
 * unique amount with cents + reference code, proof submission, and human
 * approve/reject as an atomic conditional claim. A screenshot alone NEVER
 * activates anything: proof only moves pending → proof_submitted, and
 * approval requires a reviewer (billing:write) confirming the received
 * amount equals the unique amount. Exactly one of two simultaneous
 * approvals activates; the loser gets stale/409.
 */
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { Effect, Schedule } from 'effect';
import type { Db } from '../db';
import * as s from '../db/schema';
import {
	ConflictError,
	InternalError,
	InvalidError,
	NotFoundError,
	StaleError,
	type ServiceFailure
} from '../../domain/errors';
import { formatEgp, uniqueAmountPiasters } from '../../domain/money';
import { manualPaymentMachine, type ManualPaymentStatus } from '../../domain/state-machine';
import { renderWhatsappTemplate, whatsappLink } from '../../domain/whatsapp';
import { audit, requirePermission, toEffect, type Tenant } from './tenant';
import { isUniqueViolation } from './db-errors';

export interface ManualPaymentRow {
	id: string;
	purpose: string;
	customerName: string;
	phone: string;
	method: string;
	amountPiasters: number;
	uniqueAmountPiasters: number;
	uniqueAmountLabel: string;
	referenceCode: string;
	status: ManualPaymentStatus;
	proofNote: string | null;
	activatedAt: string | null;
	version: number;
	expiresAt: string;
	createdAt: string;
	instructionsAr: string;
	whatsappLink: string | null;
}

const toRow = (r: typeof s.manualPayment.$inferSelect, orgName: string): ManualPaymentRow => ({
	id: r.id,
	purpose: r.purpose,
	customerName: r.customerName,
	phone: r.phone,
	method: r.method,
	amountPiasters: r.amountPiasters,
	uniqueAmountPiasters: r.uniqueAmountPiasters,
	uniqueAmountLabel: formatEgp(r.uniqueAmountPiasters),
	referenceCode: r.referenceCode,
	status: r.status as ManualPaymentStatus,
	proofNote: r.proofNote,
	activatedAt: r.activatedAt?.toISOString() ?? null,
	version: r.version,
	expiresAt: r.expiresAt.toISOString(),
	createdAt: r.createdAt.toISOString(),
	instructionsAr: `حوّل ${formatEgp(r.uniqueAmountPiasters)} بالظبط عبر ${r.method === 'instapay' ? 'InstaPay' : 'المحفظة'} واكتب الكود ${r.referenceCode} في الوصف. المبلغ بكسوره مميز لدفعتك — لا تقرّبه. التفعيل بعد مراجعة بشرية، مش من صورة الإثبات لوحدها.`,
	whatsappLink: r.phone
		? whatsappLink(
				r.phone,
				renderWhatsappTemplate('payment_instructions', 'ar', {
					name: r.customerName,
					org: orgName,
					amount: formatEgp(r.uniqueAmountPiasters),
					reference: r.referenceCode
				})
			)
		: null
});

function referenceCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(6));
	return 'PAY-' + [...bytes].map((b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
}

/**
 * Allocate a pending payment with a unique matchable amount. Collisions on
 * (org, unique_amount) partial-unique or reference code retry with a fresh
 * suffix — bounded Effect retry (Schedule.recurs), never an unbounded loop.
 */
function createManualPaymentEffect(
	db: Db,
	tenant: Tenant,
	input: {
		purpose: string;
		amountPiasters: number;
		method?: string;
		customerName?: string;
		phone?: string;
		ttlHours?: number;
	}
): Effect.Effect<ManualPaymentRow, ServiceFailure> {
	const attempt = (suffixSeed: number) =>
		Effect.tryPromise({
			try: async () => {
				const now = new Date();
				const suffix = ((suffixSeed + Math.floor(Math.random() * 99)) % 99) + 1;
				const row = {
					id: crypto.randomUUID(),
					organizationId: tenant.organizationId,
					purpose: input.purpose,
					customerName: input.customerName ?? '',
					phone: input.phone ?? '',
					method: input.method ?? 'instapay',
					amountPiasters: input.amountPiasters,
					uniqueAmountPiasters: uniqueAmountPiasters(input.amountPiasters, suffix),
					referenceCode: referenceCode(),
					status: 'pending',
					proofNote: null,
					proofUrl: null,
					submittedAt: null,
					reviewedBy: null,
					reviewedAt: null,
					reviewNote: null,
					activatedAt: null,
					version: 1,
					expiresAt: new Date(now.getTime() + (input.ttlHours ?? 72) * 3_600_000),
					createdAt: now,
					updatedAt: now
				};
				await db.insert(s.manualPayment).values(row);
				await audit(db, tenant, 'manual_payment.create', 'manual_payment', row.id);
				return toRow(row as typeof s.manualPayment.$inferSelect, tenant.organizationName);
			},
			// Only a proven unique-amount/reference collision is retryable;
			// any other DB failure is operational (INTERNAL, generic) and
			// must neither leak driver text nor burn the retry budget.
			catch: (err) =>
				isUniqueViolation(err, {
					columns: [
						['manual_payment.organization_id', 'manual_payment.unique_amount_piasters'],
						['manual_payment.reference_code']
					],
					indexNames: ['manual_payment_unique_amount_uq', 'manual_payment_reference_uq']
				})
					? new ConflictError('unique amount collision')
					: new InternalError(err)
		});
	return Effect.gen(function* () {
		yield* Effect.try({
			try: () => {
				requirePermission(tenant, 'billing:write');
				if (!Number.isSafeInteger(input.amountPiasters) || input.amountPiasters <= 0)
					throw new InvalidError('amountPiasters must be a positive integer');
			},
			catch: (err) => err as ServiceFailure
		});
		let seed = 0;
		return yield* attempt(seed++).pipe(
			Effect.retry({
				schedule: Schedule.recurs(9),
				while: (err) => err instanceof ConflictError
			}),
			Effect.catch((err) =>
				Effect.fail(
					err instanceof ConflictError
						? new ConflictError('could not allocate a unique amount; retry')
						: err
				)
			)
		);
	});
}

/** Proof submission: pending → proof_submitted only. Never activates. */
async function submitProofImpl(
	db: Db,
	tenant: Tenant,
	input: { id: string; proofNote: string; proofUrl?: string }
): Promise<ManualPaymentRow> {
	requirePermission(tenant, 'billing:read');
	const updated = await db
		.update(s.manualPayment)
		.set({
			status: 'proof_submitted',
			proofNote: input.proofNote,
			proofUrl: input.proofUrl ?? null,
			submittedAt: new Date(),
			version: sqlVersionBump(),
			updatedAt: new Date()
		})
		.where(
			and(
				eq(s.manualPayment.id, input.id),
				eq(s.manualPayment.organizationId, tenant.organizationId),
				eq(s.manualPayment.status, 'pending')
			)
		)
		.returning();
	if (!updated[0]) {
		const current = await getOne(db, tenant, input.id);
		throw new StaleError(`payment is ${current.status}; proof not accepted`);
	}
	await audit(db, tenant, 'manual_payment.proof', 'manual_payment', input.id);
	return toRow(updated[0], tenant.organizationName);
}

function sqlVersionBump() {
	return sql`${s.manualPayment.version} + 1`;
}

async function getOne(db: Db, tenant: Tenant, id: string) {
	const rows = await db
		.select()
		.from(s.manualPayment)
		.where(
			and(eq(s.manualPayment.id, id), eq(s.manualPayment.organizationId, tenant.organizationId))
		)
		.limit(1);
	if (!rows[0]) throw new NotFoundError('manual payment not found');
	return rows[0];
}

/**
 * Human review as atomic claim: reviewer confirms the received amount.
 * Approve sets activated_at in the same conditional UPDATE — side effects
 * (audit + WhatsApp outbox) only for the request that changed the row.
 */
async function reviewManualPaymentImpl(
	db: Db,
	tenant: Tenant,
	input: {
		id: string;
		decision: 'approved' | 'rejected';
		expectedVersion: number;
		receivedAmountPiasters?: number;
		reviewNote?: string;
	}
): Promise<ManualPaymentRow> {
	requirePermission(tenant, 'billing:write');
	const current = await getOne(db, tenant, input.id);
	if (!manualPaymentMachine.can(current.status as ManualPaymentStatus, input.decision)) {
		if (current.version !== input.expectedVersion)
			throw new StaleError('payment already reviewed concurrently');
		throw new InvalidError(`cannot move ${current.status} -> ${input.decision}`);
	}
	if (input.decision === 'approved') {
		if (input.receivedAmountPiasters !== current.uniqueAmountPiasters)
			throw new InvalidError(
				'received amount must equal the unique amount exactly (cents included)'
			);
		if (current.expiresAt.getTime() < Date.now()) throw new InvalidError('payment expired');
	}
	const now = new Date();
	const updated = await db
		.update(s.manualPayment)
		.set({
			status: input.decision,
			reviewedBy: tenant.userId,
			reviewedAt: now,
			reviewNote: input.reviewNote ?? null,
			activatedAt: input.decision === 'approved' ? now : null,
			version: input.expectedVersion + 1,
			updatedAt: now
		})
		.where(
			and(
				eq(s.manualPayment.id, input.id),
				eq(s.manualPayment.organizationId, tenant.organizationId),
				inArray(s.manualPayment.status, ['pending', 'proof_submitted']),
				eq(s.manualPayment.version, input.expectedVersion)
			)
		)
		.returning();
	if (!updated[0]) throw new StaleError('payment already reviewed concurrently');
	await audit(db, tenant, `manual_payment.${input.decision}`, 'manual_payment', input.id);
	if (input.decision === 'approved' && updated[0].phone) {
		await db.insert(s.outbox).values({
			id: crypto.randomUUID(),
			organizationId: tenant.organizationId,
			type: 'whatsapp.payment_approved',
			payloadJson: JSON.stringify({
				paymentId: input.id,
				phone: updated[0].phone,
				link: whatsappLink(
					updated[0].phone,
					renderWhatsappTemplate('payment_approved', 'ar', {
						name: updated[0].customerName,
						org: tenant.organizationName,
						reference: updated[0].referenceCode
					})
				)
			}),
			status: 'pending',
			attempts: 0,
			createdAt: now
		});
	}
	return toRow(updated[0], tenant.organizationName);
}

async function listManualPaymentsImpl(db: Db, tenant: Tenant): Promise<ManualPaymentRow[]> {
	requirePermission(tenant, 'billing:read');
	const rows = await db
		.select()
		.from(s.manualPayment)
		.where(eq(s.manualPayment.organizationId, tenant.organizationId))
		.orderBy(desc(s.manualPayment.createdAt))
		.limit(200);
	return rows.map((r) => toRow(r, tenant.organizationName));
}

export const createManualPayment = createManualPaymentEffect;
export const submitManualProof = (
	db: Db,
	tenant: Tenant,
	input: Parameters<typeof submitProofImpl>[2]
) => toEffect(() => submitProofImpl(db, tenant, input));
export const reviewManualPayment = (
	db: Db,
	tenant: Tenant,
	input: Parameters<typeof reviewManualPaymentImpl>[2]
) => toEffect(() => reviewManualPaymentImpl(db, tenant, input));
export const listManualPayments = (db: Db, tenant: Tenant) =>
	toEffect(() => listManualPaymentsImpl(db, tenant));
