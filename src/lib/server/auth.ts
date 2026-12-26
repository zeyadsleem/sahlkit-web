import { APIError, betterAuth } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { MIN_PASSWORD_LENGTH, validatePassword } from '../domain/password-policy';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { admin, twoFactor } from 'better-auth/plugins';
import { apiKey } from '@better-auth/api-key';
import { getRequestEvent } from '$app/server';
import { getDb, schema, type Db } from './db';
import { DEV_AUTH_SECRET, getEnv, parsedEnv } from './env';
import { createEmailAdapter } from './adapters/email';

const cache = new WeakMap<object, ReturnType<typeof createAuth>>();

function createAuth(db: Db) {
	// parsedEnv() fails closed in production (ENVIRONMENT=production, or a
	// production-looking URL): no secret / placeholder URL never reaches
	// this point, so the fallbacks below are unreachable in production.
	const { BETTER_AUTH_SECRET, BETTER_AUTH_URL, isProduction, raw } = parsedEnv();
	const baseURL =
		BETTER_AUTH_URL && !BETTER_AUTH_URL.includes('example.workers.dev')
			? BETTER_AUTH_URL
			: 'http://localhost:5173';
	return betterAuth({
		appName: 'SahlKit',
		baseURL,
		trustedOrigins: isProduction
			? [baseURL]
			: [
					baseURL,
					'http://localhost:5173',
					'http://127.0.0.1:5173',
					'http://localhost:4173',
					'http://127.0.0.1:4173'
				],
		// Dev-only fallback so a fresh clone runs with zero keys.
		secret: BETTER_AUTH_SECRET ?? DEV_AUTH_SECRET,
		database: drizzleAdapter(db, { provider: 'sqlite', schema, transaction: false }),
		emailAndPassword: {
			enabled: true,
			minPasswordLength: MIN_PASSWORD_LENGTH,
			autoSignIn: true,
			resetPasswordTokenExpiresIn: 30 * 60,
			// Reset link goes through the email adapter: with EMAIL_MODE=resend
			// + key it is delivered; in log mode nothing is delivered and the
			// token is never logged in production. Local dev prints the link
			// so a fresh clone can complete the flow with zero keys.
			sendResetPassword: async ({ user, url }) => {
				const isLocal =
					!isProduction && (baseURL.includes('localhost') || baseURL.includes('127.0.0.1'));
				if (isLocal) console.log(`[auth:dev] password reset link for ${user.email}: ${url}`);
				const result = await createEmailAdapter(raw).send({
					to: user.email,
					subject: 'SahlKit — إعادة تعيين كلمة المرور / Reset your password',
					html: `<p>طلبت إعادة تعيين كلمة مرور SahlKit. الرابط صالح 30 دقيقة:</p><p><a href="${url}">${url}</a></p><p>You requested a SahlKit password reset. This link is valid for 30 minutes.</p><p>لو ما طلبتش ده، تجاهل الرسالة.</p>`
				});
				if (!result.delivered && !isLocal) {
					console.error(
						`[auth] reset email not delivered (driver=${result.driver}, reason=${result.reason ?? 'unknown'}); configure EMAIL_MODE=resend`
					);
				}
			}
		},
		hooks: {
			// Server-side password policy: UI checks are UX only, this is the gate.
			before: createAuthMiddleware(async (ctx) => {
				const body = (ctx.body ?? {}) as Record<string, unknown>;
				const password =
					typeof body.password === 'string'
						? body.password
						: typeof body.newPassword === 'string'
							? body.newPassword
							: null;
				const setting = [
					'/sign-up/email',
					'/reset-password',
					'/change-password',
					'/set-password'
				].includes(ctx.path);
				if (!setting || !password) return;
				const issues = validatePassword(password, {
					email: typeof body.email === 'string' ? body.email : undefined,
					name: typeof body.name === 'string' ? body.name : undefined
				});
				if (issues.length) {
					throw new APIError('BAD_REQUEST', {
						message:
							'كلمة المرور ضعيفة: 12 حرفًا على الأقل، وليست بريدك أو اسمك أو كلمة شائعة / Weak password: at least 12 characters, not your email, name, or a common password'
					});
				}
			})
		},
		// Built-in limiter as a first line; the DB-backed atomic limiter in
		// hooks.server.ts is the durable guard (isolate memory is not).
		rateLimit: {
			enabled: true,
			window: 60,
			max: 100,
			customRules: {
				'/sign-in/email': { window: 60, max: 10 },
				'/sign-up/email': { window: 3600, max: 20 }
			}
		},
		session: {
			expiresIn: 60 * 60 * 24 * 30,
			updateAge: 60 * 60 * 24,
			cookieCache: { enabled: true, maxAge: 5 * 60 }
		},
		plugins: [
			// twoFactor + admin + apiKey are additive (nullable/defaulted
			// columns + new tables in migration 0001): existing accounts and
			// sessions keep working untouched. The organization plugin is
			// deliberately NOT enabled — see README "Better Auth plugins":
			// its member/invitation model conflicts with the template's
			// tenant layer (one-org-per-user unique guard, viewer role,
			// organization_id injection), so org/members/invitations stay
			// in services/members.ts with the same guarantees.
			twoFactor({ issuer: 'SahlKit' }),
			admin({ defaultRole: 'user', adminRoles: ['admin'] }),
			apiKey({
				rateLimit: { enabled: true, timeWindow: 24 * 60 * 60 * 1000, maxRequests: 1000 }
			}),
			sveltekitCookies(getRequestEvent)
		]
	});
}

export function getAuth(db: Db = getDb()) {
	const key = db as unknown as object;
	let auth = cache.get(key);
	if (!auth) {
		auth = createAuth(db);
		cache.set(key, auth);
	}
	return auth;
}
export type Auth = ReturnType<typeof getAuth>;
export { getEnv };
