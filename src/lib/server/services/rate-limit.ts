import { sql } from 'drizzle-orm';
import type { Db } from '../db';

/**
 * Atomic fixed-window rate limit. The increment, window reset and bound all
 * live in ONE upsert statement — two simultaneous attempts cannot both slip
 * under the limit (no read-then-write). Returns the post-increment count.
 */
export interface RateLimitResult {
	allowed: boolean;
	count: number;
	limit: number;
	retryAfterSeconds: number;
}

export async function checkRateLimit(
	db: Db,
	key: string,
	limit: number,
	windowSeconds: number,
	now = new Date()
): Promise<RateLimitResult> {
	const windowStartCutoff = new Date(now.getTime() - windowSeconds * 1000);
	const rows = (await db.all(sql`
		INSERT INTO rate_limit (key, count, window_start, updated_at)
		VALUES (${key}, 1, ${now.getTime()}, ${now.getTime()})
		ON CONFLICT(key) DO UPDATE SET
			count = CASE WHEN rate_limit.window_start <= ${windowStartCutoff.getTime()}
				THEN 1 ELSE rate_limit.count + 1 END,
			window_start = CASE WHEN rate_limit.window_start <= ${windowStartCutoff.getTime()}
				THEN ${now.getTime()} ELSE rate_limit.window_start END,
			updated_at = ${now.getTime()}
		RETURNING count, window_start
	`)) as { count: number; window_start: number }[];
	const count = Number(rows[0]?.count ?? 1);
	const windowStart = Number(rows[0]?.window_start ?? now.getTime());
	const retryAfterSeconds = Math.max(
		1,
		Math.ceil((windowStart + windowSeconds * 1000 - now.getTime()) / 1000)
	);
	return { allowed: count <= limit, count, limit, retryAfterSeconds };
}

export function clientIp(headers: Headers): string {
	return (
		headers.get('cf-connecting-ip') ??
		headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
		'unknown'
	);
}
