/**
 * Payment adapter — never blocks boot or checkout UI, and never claims a
 * hosted checkout it cannot actually open.
 * PAYMENT_MODE=none   → declared degraded mode, manual activation by admin.
 * PAYMENT_MODE=manual → InstaPay/wallet instructions + reference code;
 *                       activation needs human approval (never a screenshot).
 * PAYMENT_MODE=mor    → hosted checkout (Paddle/Polar) ONLY once a real
 *                       driver below returns a checkoutUrl. A key alone is
 *                       not a driver: until one is wired, mor degrades
 *                       honestly to manual_pending with the reason named.
 * Kashier is a future driver behind this same interface (needs a registered
 * business — see SAHLKIT.md §6).
 */
export type PaymentMode = 'none' | 'manual' | 'mor';

/**
 * Discriminated by status: `hosted` is unrepresentable without a real
 * checkoutUrl, and the other states cannot smuggle one in.
 */
export type CheckoutResult =
	| {
			mode: PaymentMode;
			status: 'hosted';
			reference: string;
			checkoutUrl: string;
			instructions?: string;
			degradedReason?: never;
	  }
	| {
			mode: PaymentMode;
			status: 'disabled' | 'manual_pending';
			reference: string;
			checkoutUrl?: never;
			instructions: string;
			/** Machine-readable reason when the configured mode degraded. */
			degradedReason?: string;
	  };

export interface PaymentAdapter {
	mode: PaymentMode;
	/** True only when checkout() can return a real hosted checkoutUrl. */
	hostedReady: boolean;
	checkout(input: { organizationId: string; amountEgp: number }): Promise<CheckoutResult>;
}

function reference(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(6));
	return 'SAHL-' + [...bytes].map((b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
}

function manualInstructions(amountEgp: number, ref: string): string {
	return `حوّل ${amountEgp} جنيه عبر InstaPay/المحفظة واكتب الكود ${ref} في الوصف، ثم انتظر اعتمادًا بشريًا.`;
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
		// No hosted driver is wired yet. Flip this only together with a
		// driver that creates a real provider checkout session (and a
		// webhook that verifies payment before activation).
		hostedReady: false,
		async checkout({ amountEgp }) {
			const ref = reference();
			if (mode === 'none') {
				return {
					mode,
					status: 'disabled',
					reference: ref,
					instructions:
						'Payments are not configured (PAYMENT_MODE=none). Activate manually from the admin panel.',
					degradedReason: 'payment_mode_none'
				};
			}
			if (mode === 'mor') {
				// Hosted-checkout driver seam: wire the provider SDK/API here
				// and return { status: 'hosted', checkoutUrl } only with a
				// URL the provider actually issued. Until then — key or no
				// key — this is manual_pending, never a fake hosted claim.
				return {
					mode,
					status: 'manual_pending',
					reference: ref,
					instructions:
						(env.PADDLE_API_KEY
							? 'Hosted checkout is not wired yet (a Paddle key alone does not create a checkout). '
							: 'Hosted checkout is not configured (no provider key). ') +
						manualInstructions(amountEgp, ref),
					degradedReason: env.PADDLE_API_KEY
						? 'hosted_driver_not_wired'
						: 'hosted_provider_key_missing'
				};
			}
			return {
				mode,
				status: 'manual_pending',
				reference: ref,
				instructions: manualInstructions(amountEgp, ref)
			};
		}
	};
}

/** Fake driver for tests/demos — deterministic, no network. */
export const fakePaymentAdapter: PaymentAdapter = {
	mode: 'manual',
	hostedReady: false,
	async checkout() {
		return {
			mode: 'manual',
			status: 'manual_pending',
			reference: 'SAHL-TEST01',
			instructions: 'Fake manual payment for tests.'
		};
	}
};
