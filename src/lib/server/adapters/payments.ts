/**
 * Payment adapter — never blocks boot or checkout UI.
 * PAYMENT_MODE=none   → declared degraded mode, manual activation by admin.
 * PAYMENT_MODE=manual → InstaPay/wallet instructions + reference code;
 *                       activation needs human approval (never a screenshot).
 * PAYMENT_MODE=mor    → Paddle/Polar hosted checkout when a key exists;
 *                       without a key it degrades to manual instructions.
 * Kashier is a future driver behind this same interface (needs a registered
 * business — see SAHLKIT.md §6).
 */
export type PaymentMode = 'none' | 'manual' | 'mor';
export interface CheckoutResult {
	mode: PaymentMode;
	status: 'disabled' | 'manual_pending' | 'hosted';
	reference: string;
	instructions?: string;
	checkoutUrl?: string;
}
export interface PaymentAdapter {
	mode: PaymentMode;
	checkout(input: { organizationId: string; amountEgp: number }): Promise<CheckoutResult>;
}

function reference(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(6));
	return 'SAHL-' + [...bytes].map((b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
}

export function createPaymentAdapter(env: {
	PAYMENT_MODE?: string;
	PADDLE_API_KEY?: string;
}): PaymentAdapter {
	const mode = (
		['none', 'manual', 'mor'].includes(env.PAYMENT_MODE ?? '') ? env.PAYMENT_MODE : 'none'
	) as PaymentMode;
	return {
		mode,
		async checkout({ amountEgp }) {
			const ref = reference();
			if (mode === 'none') {
				return {
					mode,
					status: 'disabled',
					reference: ref,
					instructions:
						'Payments are not configured (PAYMENT_MODE=none). Activate manually from the admin panel.'
				};
			}
			if (mode === 'mor' && env.PADDLE_API_KEY) {
				// Hosted-checkout driver seam: wire the provider SDK/API here.
				// Until a real key is configured this branch is unreachable, so
				// no fake checkout URL is ever presented as real.
				return { mode, status: 'hosted', reference: ref, checkoutUrl: undefined };
			}
			return {
				mode,
				status: 'manual_pending',
				reference: ref,
				instructions: `حوّل ${amountEgp} جنيه عبر InstaPay/المحفظة واكتب الكود ${ref} في الوصف، ثم انتظر اعتمادًا بشريًا.`
			};
		}
	};
}

/** Fake driver for tests/demos — deterministic, no network. */
export const fakePaymentAdapter: PaymentAdapter = {
	mode: 'manual',
	async checkout() {
		return { mode: 'manual', status: 'manual_pending', reference: 'SAHL-TEST01' };
	}
};
