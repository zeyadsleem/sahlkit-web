import * as Alchemy from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Effect from 'effect/Effect';
import * as Config from 'effect/Config';

/**
 * OPTIONAL infrastructure as code (Alchemy v2 beta, exact-pinned).
 * Not required to run or deploy SahlKit — the default deploy is wrangler
 * (`pnpm deploy`). This file exists only for teams that prefer Alchemy.
 * Provisions D1 + the SvelteKit Worker on Cloudflare's free tier.
 * No `migrations` option: app bootstrap applies the bundled migration on
 * first request against a fresh D1. Local state: the deploy token has no
 * Secrets Store permission.
 *   ALCHEMY_DEPLOY=1 CI=true pnpm deploy
 */
export const Database = Cloudflare.D1.Database('Database', {});
export const Site = Cloudflare.Website.SvelteKit('Site', {
	name: 'sahlkit-web',
	env: {
		DB: Database,
		BETTER_AUTH_SECRET: Config.Redacted('BETTER_AUTH_SECRET'),
		ENVIRONMENT: Config.String('ENVIRONMENT').pipe(Config.withDefault('production')),
		BETTER_AUTH_URL: Config.String('BETTER_AUTH_URL'),
		PAYMENT_MODE: Config.String('PAYMENT_MODE').pipe(Config.withDefault('none')),
		EMAIL_MODE: Config.String('EMAIL_MODE').pipe(Config.withDefault('log')),
		SEED_DEMO: Config.String('SEED_DEMO').pipe(Config.withDefault('false'))
	}
});
export default Alchemy.Stack(
	'SahlKitWeb',
	{ providers: Cloudflare.providers(), state: Alchemy.localState() },
	Effect.gen(function* () {
		const site = yield* Site;
		const database = yield* Database;
		return { url: site.url, databaseId: database.databaseId };
	})
);
