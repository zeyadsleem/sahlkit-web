import type { HandleClientError } from '@sveltejs/kit/hooks';
import { ClientErrorBudget } from '#lib/client-error-report.ts';

/**
 * Optional free client-error hook: reports to our own log-only endpoint
 * (POST /api/client-errors → structured JSON log). No paid service, no SDK,
 * nothing stored. Only the error name, a truncated message, and the route
 * pathname (no query string) leave the browser; the server scrubs
 * email/phone/token shapes again, rate-limits per IP, and can sample.
 * Client-side budget: max 5 reports/session, duplicates suppressed.
 * Reporting must never throw or block.
 */
const budget = new ClientErrorBudget();

export const handleError: HandleClientError = ({ error, event, kind }) => {
	const status = kind === 'framework' ? error.status : kind === 'app' ? (error.status ?? 500) : 500;
	if (import.meta.env.PROD && status >= 500) {
		try {
			const report = {
				name: error instanceof Error ? error.name : 'Error',
				message: (error instanceof Error ? error.message : String(error)).slice(0, 300),
				route: event.url.pathname
			};
			if (budget.allow(report)) {
				const payload = JSON.stringify(report);
				if (
					!navigator.sendBeacon?.(
						'/api/client-errors',
						new Blob([payload], { type: 'application/json' })
					)
				) {
					void fetch('/api/client-errors', {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: payload,
						keepalive: true
					}).catch(() => undefined);
				}
			}
		} catch {
			/* observability never breaks the page */
		}
	}
	return { message: 'Internal Error' };
};
