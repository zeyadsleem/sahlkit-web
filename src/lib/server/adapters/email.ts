/**
 * Email adapter — optional, never blocks the app.
 * EMAIL_MODE=log (default, no keys): messages are logged/queued only.
 * EMAIL_MODE=resend + RESEND_API_KEY: sends via the Resend HTTP API.
 * Missing key in resend mode degrades to log with a declared reason.
 * Callers write to the outbox first; this adapter is the drainer's driver.
 *
 * Production sender rule (docs/email-sender.md): with
 * ENVIRONMENT=production the sender must be EMAIL_FROM on a domain verified
 * with the provider (SPF/DKIM/DMARC). Resend's shared
 * onboarding@resend.dev sender only delivers to the Resend account owner,
 * so in production it — or a missing/invalid EMAIL_FROM — degrades to log
 * with a named reason instead of claiming delivery to real users.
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

export interface EmailEnv {
	ENVIRONMENT?: string;
	EMAIL_MODE?: string;
	RESEND_API_KEY?: string;
	EMAIL_FROM?: string;
}

const DEV_SENDER = 'SahlKit <onboarding@resend.dev>';

/** Parse `Name <addr@domain>` or a bare address; null when malformed. */
export function parseEmailFrom(value: string): { address: string; domain: string } | null {
	const match = value.trim().match(/^(?:[^<>]+<)?([^\s<>@]+@([^\s<>@]+\.[^\s<>@]+))>?$/);
	if (!match) return null;
	return { address: match[1].toLowerCase(), domain: match[2].toLowerCase() };
}

function isUnverifiedSenderDomain(domain: string): boolean {
	return (
		domain === 'resend.dev' ||
		domain.endsWith('.resend.dev') ||
		domain.includes('example.') ||
		domain.endsWith('.example') ||
		domain.endsWith('.invalid') ||
		domain.endsWith('.local')
	);
}

/**
 * Resolve the sender, or the declared reason sending must degrade to log.
 * Pure and testable; production never falls back to the shared dev sender.
 */
export function resolveEmailSender(
	env: EmailEnv
): { ok: true; from: string } | { ok: false; reason: string } {
	const isProduction = env.ENVIRONMENT === 'production';
	if (!env.EMAIL_FROM) {
		return isProduction
			? {
					ok: false,
					reason:
						'EMAIL_FROM is required in production (verified-domain sender, see docs/email-sender.md)'
				}
			: { ok: true, from: DEV_SENDER };
	}
	const parsed = parseEmailFrom(env.EMAIL_FROM);
	if (!parsed) return { ok: false, reason: 'EMAIL_FROM is not a valid sender address' };
	if (isProduction && isUnverifiedSenderDomain(parsed.domain)) {
		return {
			ok: false,
			reason: `EMAIL_FROM domain ${parsed.domain} is not a verified production sender (see docs/email-sender.md)`
		};
	}
	return { ok: true, from: env.EMAIL_FROM };
}

export function createEmailAdapter(env: EmailEnv): EmailAdapter {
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
			const sender = resolveEmailSender(env);
			if (!sender.ok) {
				console.error(`[email:log] not sent: ${sender.reason}`);
				return { driver: 'log', delivered: false, reason: sender.reason };
			}
			const res = await fetch('https://api.resend.com/emails', {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${env.RESEND_API_KEY}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					from: sender.from,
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
