# SahlKit Web

Arabic-first (RTL) / English production template: SvelteKit 3 + Svelte 5 + TypeScript strict,
Hono + oRPC + Zod, Effect TS core in services, Better Auth + server-side RBAC + multi-tenant, Drizzle + Cloudflare D1,
TanStack Query/Table/Form/Virtual/Charts, Paraglide i18n, Tailwind v4 + shadcn-svelte/UI SDK + Lucide,
vite-imagetools image pipeline (plain import → AVIF/WebP/JPEG srcsets, `docs/assets.md`).
Runs free on Cloudflare and **fully works with zero external keys** — payments/email/AI are
optional adapters that degrade in a declared way, never crash boot.

**The template is an engine, not a look** (2026-12-28): design authority
belongs to each project's Stitch `DESIGN.md` + exported code, translated
into tokens by `scripts/stitch-translate.mjs`; Storybook verifies the
components a project actually has. See root `DESIGN.md` and
`docs/stitch-workflow.md`. UI UX Pro Max runs before design (proposed
design system into Stitch) and after it (critical review of screens and
implementation): `docs/ui-ux-pro-max.md`.

## Quick start

```bash
pnpm install
pnpm dev          # http://localhost:5173 — Arabic RTL by default, EN toggle in header
pnpm test         # unit + concurrency (cross-tenant, conditional transition, idempotency)
pnpm run check    # svelte-check (TS strict)
pnpm run check:arch
pnpm run build && pnpm run test:e2e   # 360px RTL + axe smoke + visual
pnpm run test:visual:update  # regenerate visual baselines (binary PNGs)
pnpm run test:rtl            # every Storybook story at 360px RTL
pnpm run e2e:dossier         # summarize Playwright failures for an agent
```

No `.env` needed locally (local SQLite file + dev-only auth secret fallback).
Copy `.env.example` to `.env` when you add real keys. Never commit secrets.

## Deploy (default: wrangler)

This template ships with **placeholders, not production values** — replace both
before your first deploy:

- `wrangler.jsonc` → `d1_databases[0].database_id` is
  `REPLACE_WITH_YOUR_D1_DATABASE_ID`; put the id printed by
  `pnpm exec wrangler d1 create sahlkit-db` there.
- `wrangler.jsonc` → `vars.BETTER_AUTH_URL` is
  `https://sahlkit-web.example.workers.dev`; set it to your own
  workers.dev/custom domain (same placeholder in `cloudflare.config.ts`).
  Deploys set `ENVIRONMENT=production`: auth fails closed without a strong
  `BETTER_AUTH_SECRET` (≥32 chars, `wrangler secret put`) and a real https
  `BETTER_AUTH_URL` — missing/localhost/placeholder all refuse, by design
  (`docs/security.md`).
  The landing canonical/OG URL in `src/routes/+page.svelte` points at the
  author's live demo — change it to your domain too.

```bash
pnpm exec wrangler d1 create sahlkit-db   # put the id in wrangler.jsonc (placeholder above)
pnpm exec wrangler secret put BETTER_AUTH_SECRET
# set BETTER_AUTH_URL in wrangler.jsonc vars to your workers.dev/custom domain
pnpm deploy       # build (adapter-cloudflare) + wrangler deploy
```

**Alchemy is optional, not a requirement.** `alchemy.run.ts` + `pnpm run deploy:alchemy`
exist only for teams that prefer infrastructure-as-code; nothing in the app depends on it.

## P0 examples + core lessons (booking / store / manual payment / CRM)

`/examples` (signed in) demos the deletable booking + store examples and the
core manual-payment flow, light CRM and branding for the public tenant page
`/t/[slug]`. Guards are in SQL: atomic slot claim, cart version CAS (409),
stock CAS, checkout nonce replay, unique-amount manual payments with atomic
human approval (a screenshot alone never activates), WhatsApp wa.me ar/en
templates with a once-per-day reminder claim. Concurrency numbers and
deletion instructions: `docs/examples.md`. Effect package audit (core only,
no sleeping packages): `docs/effect.md`.

## Architecture

Backend onion (explicit): `domain → services → infra (db/adapters) → Hono/oRPC adapters (api)`.
Frontend feature architecture: `components/ui → features → routes (pages)`.
`scripts/arch-check.mjs` enforces the layers in CI (`pnpm run check:arch`).

- **Effect TS** is the service/domain effect system: services return
  `Effect<T, ServiceError>`, composed with `Effect.gen`/`pipe`, run once at the boundary
  (oRPC router / page load). **Zod/oRPC stay at the edges** — Effect never leaks into the
  contract or client. Bundle honesty: Effect is server-only (0 bytes in client assets);
  the Worker upload is ~3.8 MB / ~749 KiB gzip total (Effect + Better Auth included),
  within Cloudflare's free-tier limits. See `docs/effect.md`.
- **Multi-tenant:** shared DB, `organization_id` on every app table, composite
  indexes/uniques starting with it, injected from the session membership — never from the
  client. D1 has no RLS, so cross-tenant tests are a CI gate. Phase 1: one org per user.
- **Concurrency:** conditional transitions (guard inside the UPDATE + version CAS),
  idempotency keys with payload fingerprint (replay = original result, reuse with
  different payload = 409), unique constraints as race guards, bounded bootstrap backoff.
  Proven by `tests/concurrency.test.ts` with simultaneous requests.
- **RBAC** (`owner/admin/member/viewer`) is enforced in services/API, not hidden UI.
- **Payments adapter:** `PAYMENT_MODE=none|manual|mor`. `none` = declared disabled,
  `manual` = InstaPay/wallet instructions + reference + human approval, `mor` = hosted
  checkout (Paddle/Polar) only once a real driver returns a `checkoutUrl` — a key alone
  is not a driver, so until one is wired `mor` degrades honestly to `manual_pending`
  with `degradedReason` named. The contract is discriminated: `hosted` without a
  `checkoutUrl` fails output validation and never reaches the UI. Kashier is a future
  driver behind the same interface (needs a registered business).
- **Email adapter:** `EMAIL_MODE=log|resend`; no key = log/queue via outbox table.
  Production sender must be `EMAIL_FROM` on a provider-verified domain
  (SPF/DKIM/DMARC); the shared `onboarding@resend.dev` sender is dev-only and
  rejected in production (`docs/email-sender.md`).
- **Password reset:** `/forgot-password` → emailed link (30-minute, single-use
  token) → `/reset-password`. Delivery needs `EMAIL_MODE=resend` +
  `RESEND_API_KEY` + `EMAIL_FROM`; in log mode production sends nothing and
  never logs the token, while local dev prints the reset link to the console.
- **i18n/RTL:** Paraglide, Arabic default, locale + `dir` resolved on the server,
  logical CSS properties, local Fontsource fonts (Cairo/Tajawal/Inter), no Google Fonts.
- **UI:** only the components the template's own screens use, on UI SDK primitives, Lucide icons only; project design comes from Stitch (see `DESIGN.md`),
  mode-watcher (custom light/dark tokens; circular reveal origin = the toggle
  button's real center, correct on mobile), svelte-sonner, View Transitions
  (280ms, reduced-motion respected), WebMCP safe navigation tool
  (feature-detected), skeleton/empty/error states, visible form errors +
  submitting states (TanStack Form + sveltekit-superforms on account profile).
- **Account & settings** (`/account`): profile (superforms server action),
  password change, session list/revoke, two-factor (TOTP + backup codes),
  API keys, notification preferences, organization rename (owner).
- **Members:** invite by email (hashed single-use token, 7-day expiry,
  partial-unique pending guard, link returned once for manual sharing),
  accept flow, role change (CAS), removal (conditional delete) — owner/admin
  rules enforced in the API, audit + notifications on every change.
- **Admin:** KPIs, 14-day activity chart (TanStack Charts
  `@tanstack/charts/svelte` — the single chart library, no LayerChart),
  search + status filter, row selection with bulk activate/archive (one
  conditional UPDATE), CSV export, audit timeline (TanStack Virtual),
  outbox drain button. `defineResource` is the admin resource pattern
  (allowlist + RBAC + tenant injection + audit over oRPC/Zod).
- **Notifications (3 layers):** DB inbox is the source of truth (bell with
  unread count, inbox page, mark read/all, per-user preferences, dedupe
  keys); svelte-sonner toast when unread rises; outbox email drained with
  atomic claim + lease token, bounded retries with backoff, then `dead`,
  payloads cleared on settle. Draining is durable: a Cron Trigger every
  5 minutes (`wrangler.jsonc` `triggers.crons`, free tier, no extra keys)
  calls the secret-guarded `POST /api/internal/outbox-drain` via the
  `scheduled` handler `scripts/prepare-wrangler.mjs` adds to the adapter
  bundle (it fails the deploy loudly if the bundle shape changes).
  Opportunistic draining after requests + the admin button are backups.
- **Global search:** Cmd/Ctrl+K over items/members/notifications,
  Arabic-normalized (diacritics, ة/ه, ي/ى, إ/ا).
- **Rate limit:** atomic DB fixed-window counters on sign-in (15/15min per
  IP+email) and sign-up (20/hour per IP), plus Better Auth's built-in
  limiter as a first line. One upsert statement — no read-then-write.
- **SEO:** svelte-meta-tags canonical/OG/Twitter/JSON-LD on the landing,
  `/sitemap.xml` (public pages only) and `/robots.txt` (app paths disallowed).
- **Mobile acceptance (explicit):** 320px and 360px, no horizontal overflow,
  44px touch targets, tables become cards on mobile, bottom nav (4 items),
  readable fonts, light/dark RTL screenshots before delivery. Language
  toggle is text-only EN/عربي — never an icon.

## Quality gates

Lefthook (pre-commit format/lint staged + `.env` guard + gitleaks, commit-msg commitlint,
pre-push typecheck+unit) and GitHub Actions CI repeating everything: `vp check`
(oxlint/oxfmt), svelte-check, arch check, unit/concurrency tests, build,
`check:assets` (output-only asset gate: JS chunk ≤350 KB gzip, no data:image

> 8 KB, emitted image ≤300 KB), gitleaks,
> Playwright 360px RTL + axe. Vite+ (`vp`) — no ESLint/Prettier.

## Better Auth plugins

Enabled: **twoFactor** (TOTP + backup codes), **admin** (platform roles/ban;
nobody is platform-admin by default — promote via DB `user.role='admin'`),
**apiKey** (`@better-auth/api-key`, hashed keys, rate-limited). All additive
(nullable/defaulted columns + new tables in `migrations/0001_features.sql`,
applied by the guarded bootstrap) — existing accounts/sessions/data are
untouched.

**Deliberate deviation — organization plugin NOT enabled.** Its
member/invitation model conflicts with the template's tenant layer: phase 1
enforces one organization per user with a unique index, adds a `viewer`
role, and injects `organization_id` from the session into every query. The
plugin does not isolate app data by itself, and running both models would
create two sources of truth for membership. Organizations/members/invitations
therefore live in `services/members.ts` with the same guarantees (hashed
single-use invite tokens, conditional claims, RBAC, audit). Revisit when
org-switching lands and the one-org unique index is dropped.

## Honest limits

- Email delivery still needs `EMAIL_MODE=resend` + key + verified-domain
  `EMAIL_FROM` (`docs/email-sender.md`); in log mode the drainer marks rows
  `skipped` (never claims delivery) and invite links are returned once to
  the inviter for manual sharing. Bounce/complaint webhooks not wired yet.
- No MapLibre/QR/PDF yet (`add`-module candidates). Demo items are labelled
  demo data. One organization per user (phase 1).
- WAF/Bot rules need a custom domain; on workers.dev protection is app-level
  (security headers, fail-closed auth, CSP enforced subset + strict
  report-only target with a documented promotion rule, `docs/security.md`)
  — documented, not promised away.
- Hosted payments (`mor`) have no wired driver yet: checkout degrades to
  `manual_pending` with the reason named, never a fake hosted claim.

See `ARCHITECTURE.md`, `AGENTS.md`, `docs/effect.md`, `docs/security.md`,
`docs/email-sender.md`, `docs/release-upgrade.md` (versioning, compatibility
contract, upgrade + rollback flow).
