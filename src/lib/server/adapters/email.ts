/**
 * Email adapter — optional, never blocks the app.
 * EMAIL_MODE=log (default, no keys): messages are logged/queued only.
 * EMAIL_MODE=resend + RESEND_API_KEY: sends via the Resend HTTP API.
 * Missing key in resend mode degrades to log with a declared reason.
 * Callers write to the outbox first; this adapter is the drainer's driver.
 */
export interface EmailMessage {
	to: string;
	subject: string;
	html: string;
}
export interface EmailResult {
	driver: 'log' | 'resend';
	delivered: boolean;
	reason?: string;
}
export interface EmailAdapter {
	send(msg: EmailMessage): Promise<EmailResult>;
}

export function createEmailAdapter(env: {
	EMAIL_MODE?: string;
	RESEND_API_KEY?: string;
	EMAIL_FROM?: string;
}): EmailAdapter {
	return {
		async send(msg) {
			if (env.EMAIL_MODE !== 'resend' || !env.RESEND_API_KEY) {
				console.log(`[email:log] to=${msg.to} subject=${msg.subject}`);
				return {
					driver: 'log',
					delivered: false,
					reason: env.EMAIL_MODE === 'resend' ? 'RESEND_API_KEY missing' : 'EMAIL_MODE=log'
				};
			}
			const res = await fetch('https://api.resend.com/emails', {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${env.RESEND_API_KEY}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					from: env.EMAIL_FROM ?? 'SahlKit <onboarding@resend.dev>',
					to: msg.to,
					subject: msg.subject,
					html: msg.html
				}),
				signal: AbortSignal.timeout(10_000)
			});
			return {
				driver: 'resend',
				delivered: res.ok,
				reason: res.ok ? undefined : `HTTP ${res.status}`
			};
		}
	};
}
