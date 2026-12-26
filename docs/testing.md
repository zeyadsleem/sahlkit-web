# Testing — منظومة الاختبارات

Every layer runs the real code. No mocked SQL, no mocked auth, no
screenshot-only claims: numbers below are from an actual local run
(2026-12-26), and CI (`.github/workflows/ci.yml`, Vite+ `setup-vp`,
no Corepack) runs the same gates.

## Layers and commands

| Layer              | Command                                           | Where                                                      | What it proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit + concurrency | `pnpm run test` (`vp test run`)                   | `tests/*.test.ts`                                          | Domain, services, simultaneous-request races (booking/store/members/idempotency), image pipeline, password policy                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Integration API/DB | `pnpm run test:integration`                       | `tests/integration/api-db.test.ts`                         | Real Hono app + real oRPC router + real Better Auth signup/session cookies against in-memory libSQL with the real migrations (`tests/helpers/in-memory-db.ts`): health, 401 fail-closed, tenant isolation (see/transition/bulk), idempotency replay vs conflict, CAS stale vs win, input validation 400, RBAC viewer 403 vs owner 200                                                                                                                                                                                                                                                                           |
| Contract           | `pnpm run test:contract`                          | `tests/contract/contract.test.ts`                          | All **46 procedures** in `src/lib/shared/contract.ts` have an output schema; each has an input schema or is in the explicit no-input list (15); no input accepts `organizationId`/`tenantId`/`orgId`; router implements exactly the contract paths with the **same schema objects**; the browser client is `ContractRouterClient<Contract>` and a typed call hits `/api/rpc/<path>` with the `{ json }` wire shape; schemas reject bad payloads                                                                                                                                                                 |
| Acceptance         | `pnpm run test:acceptance`                        | `tests/acceptance/product-rules.test.ts`                   | Product rules as executable checks: text-only EN/عربي capsule, never a language/globe icon anywhere in `src/**/*.svelte`; strong passwords (min 12, common incl. `password1234`, email/name/repeated) enforced server-side in Better Auth; RBAC matrix (viewer read-only, member cannot manage members/admin/billing/org); integer piasters; booking one-claim-per-slot-per-tenant + cancel frees slot; store 250/500/1000g separate variants, checkout moves stock exactly once (nonce replay), over-stock checkout rejected, stock never negative; mobile bottom nav max 4; local Fontsource, no Google Fonts |
| E2E + screens      | `pnpm run test:e2e` / `pnpm run test:e2e:screens` | `e2e/*.spec.ts`                                            | Playwright projects `mobile-320`, `mobile-360`, `desktop-1280`. `e2e/screens.spec.ts` (desktop-1280 project) is the matrix **320/360/1280 × RTL(ar)/LTR(en) × light/dark = 12 cells**: correct `dir`/`lang`, dark class, no horizontal overflow on `/` and `/login`, capsule visible with EN/عربي text and zero `<svg>` inside, axe zero critical/serious, screenshot per cell in `test-results/screens/`                                                                                                                                                                                                       |
| Storybook          | `pnpm run storybook` / `pnpm run storybook:build` | `.storybook/`, `src/lib/components/ui/**/*.stories.svelte` | Component catalog, CSF via native `preview.meta` (Storybook 11). 9 UI components, **28 stories**: Button (10), Badge (6), Input (3), Switch (3), Skeleton (2), Card, Label, Select, ResponsiveImage. Preview is Arabic RTL with local fonts + `src/app.css` tokens                                                                                                                                                                                                                                                                                                                                              |

`pnpm run test` already includes integration/contract/acceptance
(`tests/**/*.test.ts`); the named scripts exist so CI reports each gate
by name and a failure points at the right layer.

## Storybook compatibility (verified, not assumed)

`storybook@11.1.0` + `@storybook/sveltekit@11.1.0` declare peers
`@sveltejs/kit ^3.0.0`, `svelte ^5.0.0`, `vite ^8.0.0`,
`typescript ^5.9.0 || ^6.0.0 || ^7.0.0` — all satisfied by this repo
(SvelteKit 3.5, Svelte 5.62, Vite+ core 8.4, TS 6). It installs and
**builds** (`storybook-static/`, gitignored); no fallback catalog was
needed. Telemetry is disabled in the scripts
(`STORYBOOK_DISABLE_TELEMETRY=1`).

## Testability seams (the only production-code changes)

- `createApi({ db, auth })` and `RpcContext.auth?` / `getAuth(db)`:
  optional injection so integration tests drive the real Hono/oRPC/auth
  stack on an in-memory DB. Defaults are unchanged in production.
- Two real bugs the new tests caught and fixed:
  1. `password1234` passed the password policy (common base + digits).
     `validatePassword` now rejects common-base-plus-trailing-digits.
  2. Viewer hitting `billing/status` got **500**, not 403
     (`requirePermission` threw `ServiceError` outside `guard()` in the
     router). Router now maps it via `permit()` — same for
     `billing/checkout` and `admin/drainOutbox`.

## Local run numbers (2026-12-26)

- `vp test run`: **63/63 tests, 8 files** (integration 12, contract 9,
  acceptance 10, pre-existing unit/concurrency/features/p0/assets/
  password 32).
- `pnpm run build`: OK. `pnpm run check` (svelte-check): **0 errors**,
  9 pre-existing warnings in admin page. `vp check`: 0 errors,
  1 pre-existing warning in `scripts/arch-check.mjs`.
  `pnpm run check:arch`: OK.
- `pnpm run test:e2e:screens`: **12/12** matrix cells passed
  (axe critical/serious = 0 in every cell, no overflow).
- `pnpm run storybook:build`: OK, 28 stories in `index.json`.
- Full `pnpm run test:e2e` (mobile projects too) is a CI gate; run it
  after a build — it resets `.cloudflare/state` first.

## Rules for adding tests

- A new contract procedure must land with its schemas; contract tests
  fail until the count/no-input list is updated deliberately.
- A new UI component gets a `.stories.svelte` next to it.
- A new product rule gets an acceptance test, not only a docs line.
- Concurrency: simultaneous-request tests are a release gate
  (see AGENTS.md) — exactly one winner, numbers reported.

## MSW, visual regression, failure evidence, RTL gate (2026-12-26)

| Layer                | Command                                                                                            | What it proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MSW network boundary | `pnpm run test` (`tests/msw.test.ts`)                                                              | Real typed oRPC client + real fetch against MSW handlers (`tests/mocks/handlers.ts`, oRPC `{json}` wire shape): happy health/items, per-test 500 override + `resetHandlers`, `onUnhandledRequest: 'error'` fails unmocked requests. Same handlers run in Storybook via a preview loader (`msw/browser`, worker in `.storybook/public/`, never shipped to production); per-story override via `parameters.msw.handlers`. msw is pinned to v2: v3.0.13 hung on matched requests in Node here, and msw-storybook-addon peers lag — hence the hand-rolled loader, no addon. |
| Visual regression    | `pnpm run test:visual` / `test:visual:update`                                                      | `e2e/visual.spec.ts` `toHaveScreenshot` on stable public pages (landing 360/1280 light, 360 dark, login 360 light; RTL, fonts awaited, reduced motion, animations disabled, caret hidden, `maxDiffPixelRatio: 0.01`). Baselines in `e2e/visual.spec.ts-snapshots/`. **Baselines are binary PNGs — a text-only GitHub connector cannot push them**; generate locally and push with real git, or regenerate in CI and commit from there.                                                                                                                                  |
| Failure evidence     | any e2e run, then `pnpm run e2e:dossier`                                                           | Playwright keeps trace/screenshot/video `retain-on-failure`, reporters list+html+`test-results/results.json`; `scripts/failure-dossier.mjs` summarizes failures (test, project, error, attachment paths) into `test-results/failure-dossier.md` for the agent.                                                                                                                                                                                                                                                                                                          |
| RTL gate (strict)    | `pnpm run test` (`tests/rtl-components.test.ts`) + `pnpm run storybook:build && pnpm run test:rtl` | Every one of the 67 UI components has an Arabic story (preview pins `lang=ar dir=rtl`), no physical-direction classes (`ml-/mr-/pl-/pr-/text-left/right`), directional icons flip via `cn-rtl-flip`; runtime check renders every story at 360px asserting RTL, no horizontal overflow, no page errors. A component that fails does not enter the template.                                                                                                                                                                                                              |
| Observability        | `tests/observability.test.ts`                                                                      | evlog wide events + Axiom mode resolution (console degraded without keys), redaction/scrubbing, deeper health, client-error hook. See `docs/observability.md`.                                                                                                                                                                                                                                                                                                                                                                                                          |

## Component library (shadcn-svelte, official list)

All **66 official components** from shadcn-svelte `llms.txt` (verified
2026-12-26) plus `responsive-image`: 62 registry items (style `nova`)
installed by `scripts/install-shadcn-registry.mjs` (`pnpm run
components:install`) because `shadcn-svelte add --all` prompts about
existing files even with `-y` and hangs unattended; the script applies
the same registry files/aliases and the Lucide icon transform the CLI
does. Combobox, Date Picker, Data Table (TanStack), and Typography are
docs compositions in shadcn-svelte (no registry item) — implemented once
from registry primitives. Button/Input/Label/Select/Switch/Badge/Card/
Skeleton/Alert/Table are project-adapted (UI SDK behaviors, tokens,
RTL) and kept on re-install. Every component has an Arabic Storybook
story; `docs/components-manifest.json` is the machine-readable manifest
(`pnpm run generate:manifest`), also exposed read-only via WebMCP
`sahlkit_list_components`. Cinder evaluation + animation rules:
`docs/design-system.md`.
