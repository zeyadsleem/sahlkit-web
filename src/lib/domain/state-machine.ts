/**
 * Tiny state-machine helper — pure domain, no library needed at this size.
 * One definition drives: transition validation in services, the conditional
 * UPDATE guard (expected status in WHERE), and UI affordances. Terminal
 * states have no outgoing transitions; self-transitions are never implicit.
 */
export interface StateMachine<S extends string> {
	readonly states: readonly S[];
	can(from: S, to: S): boolean;
	next(from: S): readonly S[];
	isTerminal(state: S): boolean;
	assert(from: S, to: S): void;
}

export function defineMachine<const T extends Record<string, readonly (keyof T & string)[]>>(
	transitions: T
): StateMachine<keyof T & string> {
	type S = keyof T & string;
	const states = Object.keys(transitions) as S[];
	return {
		states,
		can: (from, to) => transitions[from]?.includes(to) ?? false,
		next: (from) => transitions[from] ?? [],
		isTerminal: (state) => (transitions[state]?.length ?? 0) === 0,
		assert(from, to) {
			if (!this.can(from, to)) throw new Error(`invalid transition ${from} -> ${to}`);
		}
	};
}

/* Example machines (booking/store/manual-payment) live with their examples
   so deleting an example deletes its machine too. Item machine: domain/items. */
export const bookingMachine = defineMachine({
	confirmed: ['cancelled', 'completed', 'no_show'],
	cancelled: [],
	completed: [],
	no_show: []
} as const);
export type BookingStatus = keyof typeof bookingMachine extends never
	? never
	: 'confirmed' | 'cancelled' | 'completed' | 'no_show';

export const orderMachine = defineMachine({
	pending: ['paid', 'cancelled'],
	paid: ['fulfilled', 'refunded'],
	fulfilled: [],
	cancelled: [],
	refunded: []
} as const);
export type OrderStatus = 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded';

export const manualPaymentMachine = defineMachine({
	pending: ['proof_submitted', 'approved', 'rejected', 'expired'],
	proof_submitted: ['approved', 'rejected', 'expired'],
	approved: [],
	rejected: [],
	expired: []
} as const);
export type ManualPaymentStatus =
	| 'pending'
	| 'proof_submitted'
	| 'approved'
	| 'rejected'
	| 'expired';
