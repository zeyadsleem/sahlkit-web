/**
 * Proven unique-violation classification for SQLite-family drivers
 * (libSQL local, D1 in production, Drizzle batch wrappers on top).
 *
 * A bare "constraint failed" / SQLITE_CONSTRAINT_UNIQUE code is NOT proof
 * of a specific business conflict: a primary-key collision, an FK or
 * NOT NULL failure, or a dead database must stay an operational
 * (internal) error, never a client-facing 409. Only a violation that
 * names the exact expected columns — or the exact expected index —
 * counts as the conflict the caller designed for.
 */
export interface UniqueViolationSpec {
	/** Acceptable exact column sets, e.g. [['booking.organization_id', 'booking.starts_at']]. */
	columns?: string[][];
	/** Acceptable exact index names, e.g. ['booking_slot_claim_uq']. */
	indexNames?: string[];
}

function* causeChain(err: unknown): Generator<Record<string, unknown>> {
	const seen = new Set<unknown>();
	let current: unknown = err;
	for (let depth = 0; depth < 6 && current != null && !seen.has(current); depth++) {
		seen.add(current);
		if (typeof current !== 'object') return;
		yield current as Record<string, unknown>;
		current = (current as { cause?: unknown }).cause;
	}
}

/** Column list from "UNIQUE constraint failed: t.a, t.b[: SQLITE_...]". */
function uniqueColumns(message: string): string[] | null {
	const match = /unique constraint failed:\s*([^\n;]+)/i.exec(message);
	if (!match) return null;
	return match[1]
		.split(':')[0]
		.split(',')
		.map((col) =>
			col
				.trim()
				.replace(/^[`"'[]|[`"'\]]$/g, '')
				.toLowerCase()
		)
		.filter(Boolean);
}

export function isUniqueViolation(err: unknown, spec: UniqueViolationSpec): boolean {
	const expectedColumns = (spec.columns ?? []).map(
		(cols) => new Set(cols.map((c) => c.toLowerCase()))
	);
	const indexNames = (spec.indexNames ?? []).map((n) => n.toLowerCase());
	for (const node of causeChain(err)) {
		const message = typeof node.message === 'string' ? node.message : '';
		if (!/unique/i.test(message)) continue;
		const lower = message.toLowerCase();
		if (indexNames.some((name) => lower.includes(name))) return true;
		const columns = uniqueColumns(message);
		if (
			columns &&
			expectedColumns.some(
				(expected) => expected.size === columns.length && columns.every((col) => expected.has(col))
			)
		) {
			return true;
		}
	}
	return false;
}
