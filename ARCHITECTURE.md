# SahlKit Web — Architecture

## Stack (ready libraries, actually imported — audit by grep, not package.json)

SvelteKit 3 + Svelte 5 runes + TS strict · Vite+ (vp/oxlint/oxfmt) · pnpm pinned ·
Tailwind v4 + clsx/tailwind-merge/tailwind-variants · shadcn-svelte on UI SDK
(@ui-sdk/core+svelte) · Lucide only · Fontsource local · mode-watcher · svelte-sonner ·
tw-animate-css · TanStack Query/Table/Form/Virtual · Paraglide (ar/en, server RTL) ·
Hono + oRPC + Zod · Effect TS (services/domain) · Drizzle + D1 (libSQL local) ·
Better Auth + RBAC · svelte-meta-tags · date-fns · Lefthook + GitHub Actions ·
wrangler default deploy (Alchemy optional).

## Layers

Backend onion: `src/lib/domain` (pure: RBAC matrix, item state machine) →
`src/lib/server/services` (Effect-typed use cases, tenant injection, audit) →
infra `src/lib/server/db` + `src/lib/server/adapters` (payments/email) →
adapters `src/lib/server/api` (Hono app + oRPC router, request_id, error mapping).
Frontend: `src/lib/components/ui` (shadcn/UI SDK primitives) → `src/lib/features` →
`src/routes` (pages). `src/lib/shared/contract.ts` is the oRPC+Zod contract.
Enforced by `scripts/arch-check.mjs` in CI.

## Data & concurrency

organization_id everywhere, session-injected; conditional UPDATE transitions with
version CAS; idempotency (unique org+key, SHA-256 fingerprint, batch insert);
audit_log + outbox tables; bootstrap applies bundled migrations additively with
bounded backoff. Tests: tests/concurrency.test.ts + tests/p0-examples.test.ts
(simultaneous requests, exact winners, numbers in docs/examples.md).

## P0 lessons merged (2026-12-26)

Deletable examples: booking (atomic slot claim partial-unique, conditional
cancel, reminder outbox) and store (250/500/1000g variants, versioned cart
409, stock CAS, checkout nonce replay) in `services/examples/`. Core:
manual payments (unique cents amount + reference, proof, atomic human
approve — screenshot never activates), WhatsApp wa.me ar/en templates +
once/day reminder claim, money in piasters with central rounding,
timezone slots, state-machine helper, public tenant page /t/[slug] with
brand, light CRM, 7 safe WebMCP read/search tools. See docs/examples.md
and the Effect package audit in docs/effect.md.

## Env

Optional integrations never crash boot. Only a production BETTER_AUTH_URL without
BETTER_AUTH_SECRET fails closed. Secrets via wrangler secret / .env (gitignored).
