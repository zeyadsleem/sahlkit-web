# Security — fail-closed auth, CSP rollout, abuse bounds

## Auth fails closed on ENVIRONMENT, not URL shape

`ENVIRONMENT=development|test|production` (`src/lib/server/env.ts`).
Deploys set `ENVIRONMENT=production` (`wrangler.jsonc` vars,
`alchemy.run.ts` default; a `cf deploy` must set it as a Worker var —
it is deliberately absent from `cloudflare.config.ts`, whose bindings
adapter-cloudflare syncs into local dev/test/preview processes). In production all of
these are mandatory, whatever the URL looks like — missing, localhost, or
the template placeholder all fail closed at first auth use with the
variable named (never a secret value):

- `BETTER_AUTH_SECRET`: set via `wrangler secret put`, ≥ 32 characters,
  not the dev-only fallback literal.
- `BETTER_AUTH_URL`: your real `https://` domain (workers.dev subdomain
  or custom domain), not localhost / `*.example.*`.

A production-looking URL without `ENVIRONMENT` is also treated as
production (defense in depth for older deploys). Development/test keep
the zero-key path: dev fallback secret, localhost trusted origins, and
the reset link printed to the local console. In production, trusted
origins are exactly `[BETTER_AUTH_URL]` and reset tokens are never logged.

Local `wrangler dev` against the production vars will therefore refuse
auth until you override in `.dev.vars` (gitignored):

```ini
ENVIRONMENT=development
BETTER_AUTH_URL=http://localhost:8787
```

## CSP: enforced gradually, safely

Single source: `src/lib/csp.ts`, fed to SvelteKit's `csp` config in
`vite.config.ts` (Kit stamps page responses and augments with nonce/hash
sources); `hooks.server.ts` stamps the enforced subset on API/auth
responses Kit never renders.

- **Phase 1 — enforced now:** `object-src 'none'`, `base-uri 'self'`,
  `frame-ancestors 'none'`, `form-action 'self'`, `frame-src 'none'`,
  and resource allowlists (`img/font/connect/manifest/media/worker`)
  limited to `'self'` (+ `data:`/`blob:` where the app needs them).
  The app loads nothing cross-origin (local Fontsource fonts, no
  embeds), so this cannot break pages. No `unsafe-inline`/`unsafe-eval`.
- **Phase 2 — report-only target:** adds `default-src 'self'`,
  `script-src 'self'`, `style-src 'self'` (Kit nonces/hashes cover its
  own inline script/style). Known blocker before enforcement:
  mode-watcher's inline theme script (observed `script-src-elem` /
  `style-src-elem` inline violations on `/` in local e2e) needs the Kit
  nonce plumbed through
  (`<ModeWatcher nonce={…}>`), otherwise enforcing `script-src` causes a
  theme flash. Inline style **attributes** are permanent (components set
  `style="…"`), so the target keeps `style-src-attr 'unsafe-inline'`;
  style **elements** get no such allowance.
- **Promotion rule:** move a directive from `CSP_REPORT_ONLY` to
  `CSP_ENFORCED` only after production logs show zero violations for it
  across a full release, and add/adjust the gate in
  `tests/production-hardening.test.ts` in the same change. Never add
  `unsafe-inline` to script/style-src to make violations disappear.

Other headers (HSTS, nosniff, frame deny, referrer, permissions) are set
in `hooks.server.ts` on every response. WAF/Bot rules still need a
custom domain; on workers.dev protection is app-level, as documented.

## Abuse bounds

- Sign-in 15/15min per IP+email, sign-up 20/hour per IP (atomic DB
  counters, `services/rate-limit.ts`), plus Better Auth's limiter.
- `POST /api/client-errors`: ≤ 2048-byte body (413), 20/min per IP
  atomic limit (429 + `retry-after`), deterministic sampling via
  `CLIENT_ERROR_SAMPLE_RATE` (0–1, default 1), client budget of
  5 reports/session with duplicate suppression. See
  `docs/observability.md`.
- `POST /api/internal/outbox-drain` (cron): shared-secret header
  (`BETTER_AUTH_SECRET`, constant-time compare), 12/min global limit,
  503 when no secret is configured — fail closed, never public.
