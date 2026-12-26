/**
 * Timezone-aware booking slots — pure domain (Intl only, no date library
 * needed for wall-clock math; date-fns stays for formatting elsewhere).
 * Slots are defined in the tenant's IANA timezone (e.g. Africa/Cairo) and
 * stored/compared in UTC. DST is handled by resolving the zone offset at
 * the target instant, iterated twice so transition days converge.
 */
export interface Slot {
	/** UTC ISO instant — the claim key. */
	startsAt: string;
	endsAt: string;
	/** Wall-clock label in the tenant timezone, e.g. "10:30". */
	label: string;
	timezone: string;
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();
function formatter(timezone: string): Intl.DateTimeFormat {
	let f = dtfCache.get(timezone);
	if (!f) {
		f = new Intl.DateTimeFormat('en-US', {
			timeZone: timezone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hourCycle: 'h23'
		});
		dtfCache.set(timezone, f);
	}
	return f;
}

export function isValidTimezone(timezone: string): boolean {
	try {
		formatter(timezone).format(new Date());
		return true;
	} catch {
		return false;
	}
}

/** Offset (ms) of `timezone` at instant `date`: localWallClock - UTC. */
function zoneOffsetMs(timezone: string, date: Date): number {
	const parts = Object.fromEntries(
		formatter(timezone)
			.formatToParts(date)
			.filter((p) => p.type !== 'literal')
			.map((p) => [p.type, Number(p.value)])
	);
	const asUtc = Date.UTC(
		parts.year,
		parts.month - 1,
		parts.day,
		parts.hour % 24,
		parts.minute,
		parts.second
	);
	return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Wall-clock date+time in `timezone` → UTC Date. */
export function zonedTimeToUtc(
	dateIso: string, // YYYY-MM-DD (tenant-local calendar day)
	timeHm: string, // HH:MM (tenant-local wall clock)
	timezone: string
): Date {
	const [y, mo, d] = dateIso.split('-').map(Number);
	const [h, mi] = timeHm.split(':').map(Number);
	if (![y, mo, d, h, mi].every(Number.isFinite)) throw new Error('invalid date/time');
	let utc = Date.UTC(y, mo - 1, d, h, mi);
	for (let i = 0; i < 2; i++)
		utc = Date.UTC(y, mo - 1, d, h, mi) - zoneOffsetMs(timezone, new Date(utc));
	return new Date(utc);
}

/** Tenant-local calendar day key (YYYY-MM-DD) for an instant — reminder/day claims. */
export function dayKeyInTimezone(date: Date, timezone: string): string {
	const parts = Object.fromEntries(
		formatter(timezone)
			.formatToParts(date)
			.filter((p) => p.type !== 'literal')
			.map((p) => [p.type, p.value])
	);
	return `${parts.year}-${parts.month}-${parts.day}`;
}

export function labelInTimezone(date: Date, timezone: string, locale: 'ar' | 'en' = 'ar'): string {
	return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
		timeZone: timezone,
		hour: 'numeric',
		minute: '2-digit'
	}).format(date);
}

/**
 * Generate bookable slots for one tenant-local day.
 * e.g. generateSlots({date:'2026-12-27', timezone:'Africa/Cairo', open:'10:00', close:'18:00', stepMinutes:30})
 */
export function generateSlots(input: {
	date: string;
	timezone: string;
	open: string;
	close: string;
	stepMinutes: number;
	durationMinutes?: number;
}): Slot[] {
	const { date, timezone, open, close, stepMinutes } = input;
	const duration = input.durationMinutes ?? stepMinutes;
	if (!isValidTimezone(timezone)) throw new Error(`invalid timezone ${timezone}`);
	if (stepMinutes < 5 || stepMinutes > 480) throw new Error('stepMinutes out of range');
	const start = zonedTimeToUtc(date, open, timezone).getTime();
	const end = zonedTimeToUtc(date, close, timezone).getTime();
	const slots: Slot[] = [];
	for (let t = start; t + duration * 60_000 <= end; t += stepMinutes * 60_000) {
		slots.push({
			startsAt: new Date(t).toISOString(),
			endsAt: new Date(t + duration * 60_000).toISOString(),
			label: labelInTimezone(new Date(t), timezone),
			timezone
		});
	}
	return slots;
}
