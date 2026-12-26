/**
 * Money — pure domain. All amounts are integer piasters (1 EGP = 100).
 * Floats never carry money: parse/format/round happen here, centrally,
 * so every service rounds the same way (half-up, away from zero).
 */
export type Piasters = number;

export function assertPiasters(value: number, field = 'amount'): Piasters {
	if (!Number.isSafeInteger(value)) throw new Error(`${field} must be integer piasters`);
	return value;
}

/** EGP (possibly fractional, e.g. form input) → piasters, half-up. */
export function egpToPiasters(egp: number): Piasters {
	if (!Number.isFinite(egp)) throw new Error('amount must be finite');
	const sign = egp < 0 ? -1 : 1;
	return sign * Math.round(Math.abs(egp) * 100);
}

export function piastersToEgp(piasters: Piasters): number {
	return assertPiasters(piasters) / 100;
}

/** Percentage of an amount (discount/tax/commission), rounded half-up once. */
export function percentOf(piasters: Piasters, percent: number): Piasters {
	if (!Number.isFinite(percent)) throw new Error('percent must be finite');
	const raw = (assertPiasters(piasters) * percent) / 100;
	const sign = raw < 0 ? -1 : 1;
	return sign * Math.round(Math.abs(raw));
}

export function sumPiasters(values: readonly Piasters[]): Piasters {
	return values.reduce((acc, v) => acc + assertPiasters(v), 0);
}

/** "1,250.37" — always two decimals so unique-amount cents are visible. */
export function formatPiasters(piasters: Piasters, locale: 'ar' | 'en' = 'ar'): string {
	const value = piastersToEgp(piasters);
	return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	}).format(value);
}

export function formatEgp(piasters: Piasters, locale: 'ar' | 'en' = 'ar'): string {
	return locale === 'ar'
		? `${formatPiasters(piasters, locale)} ج.م`
		: `EGP ${formatPiasters(piasters, locale)}`;
}

/**
 * Manual-payment unique amount: base rounded up to whole EGP + a 1..99
 * piaster suffix, so an incoming InstaPay/wallet transfer is matchable to
 * exactly one pending payment by its cents alone. Uniqueness among pending
 * payments is enforced by a partial unique index in SQL; callers retry
 * with the next suffix on conflict (bounded).
 */
export function uniqueAmountPiasters(basePiasters: Piasters, suffix: number): Piasters {
	if (!Number.isInteger(suffix) || suffix < 1 || suffix > 99)
		throw new Error('suffix must be 1..99');
	const wholeEgp = Math.ceil(assertPiasters(basePiasters) / 100) * 100;
	return wholeEgp + suffix;
}
