/**
 * Client-error reporting budget (docs/observability.md): at most
 * MAX_REPORTS_PER_SESSION reports per page session, and the same
 * name+message+route is reported once. A render loop or a broken deploy
 * must not turn every visitor into a log flood — the server additionally
 * rate-limits per IP and can sample (CLIENT_ERROR_SAMPLE_RATE).
 */
export const MAX_CLIENT_ERROR_REPORTS_PER_SESSION = 5;

export interface ClientErrorReport {
	name: string;
	message: string;
	route: string;
}

export class ClientErrorBudget {
	#seen = new Set<string>();
	#sent = 0;

	/** True (and consumes budget) when this report may be sent. */
	allow(report: ClientErrorReport): boolean {
		if (this.#sent >= MAX_CLIENT_ERROR_REPORTS_PER_SESSION) return false;
		const key = `${report.name}\n${report.route}\n${report.message}`;
		if (this.#seen.has(key)) return false;
		this.#seen.add(key);
		this.#sent += 1;
		return true;
	}

	get sent(): number {
		return this.#sent;
	}
}
