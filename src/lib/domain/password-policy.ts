/** Password policy (pure domain): min 12, never the email/name, no common passwords. */
export const MIN_PASSWORD_LENGTH = 12;
const COMMON = new Set([
	'password',
	'password123',
	'123456789012',
	'1234567890',
	'qwerty123456',
	'letmein12345',
	'admin1234567',
	'welcome12345',
	'iloveyou1234',
	'football1234',
	'baseball1234',
	'dragon123456',
	'monkey123456',
	'sunshine1234',
	'princess1234',
	'superman1234',
	'trustno12345',
	'starwars1234',
	'whatever1234',
	'freedom12345',
	'hello1234567',
	'world1234567',
	'computer1234',
	'internet1234',
	'samsung12345',
	'google123456',
	'facebook1234',
	'instagram123',
	'whatsapp1234',
	'egypt1234567',
	'cairo1234567',
	'allah1234567',
	'mohamed12345',
	'ahmed1234567',
	'sahlkit12345',
	'changeme1234'
]);
const norm = (s: string) =>
	s
		.trim()
		.toLowerCase()
		.replace(/[\s._-]+/g, '');
export type PasswordIssue =
	| 'too_short'
	| 'too_long'
	| 'equals_email'
	| 'equals_name'
	| 'common'
	| 'repeated';
export function validatePassword(
	password: string,
	ctx: { email?: string | undefined; name?: string | undefined } = {}
): PasswordIssue[] {
	const issues: PasswordIssue[] = [];
	if (password.length < MIN_PASSWORD_LENGTH) issues.push('too_short');
	if (password.length > 128) issues.push('too_long');
	const p = norm(password);
	if (ctx.email) {
		const email = ctx.email.trim().toLowerCase();
		if (password.toLowerCase() === email || p === norm(email.split('@')[0] ?? ''))
			issues.push('equals_email');
	}
	if (ctx.name && ctx.name.trim().length >= 3 && p === norm(ctx.name)) issues.push('equals_name');
	// Common base + trailing digits is still common (password1234, admin2024…).
	const base = p.replace(/\d+$/, '');
	if (COMMON.has(password.toLowerCase()) || COMMON.has(p) || COMMON.has(base))
		issues.push('common');
	if (/^(.)\1+$/.test(password)) issues.push('repeated');
	return issues;
}
/** 0 weak … 4 strong, for the strength meter only; validatePassword is the gate. */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
	if (!password) return 0;
	let score = 0;
	if (password.length >= MIN_PASSWORD_LENGTH) score++;
	if (password.length >= 16) score++;
	if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
	if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
	if (validatePassword(password).length) score = Math.min(score, 1);
	return Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
}
