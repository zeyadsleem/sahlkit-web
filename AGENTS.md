# SahlKit Web — agent rules

- Ready libraries only, actually imported (grep imports before claiming the stack).
  Never hand-build tables/forms/charts/icons/auth/i18n/toasts.
- Backend onion domain→services→infra→Hono/oRPC; frontend UI→features→pages.
  `pnpm run check:arch` must pass. Effect TS is essential/core in services
  (typed errors, `Effect.gen`, bounded retry; see `docs/effect.md`) — every new
  or rebuilt service returns `Effect<T, ServiceError>`; Zod/oRPC stay at boundaries,
  Effect never reaches contract/client.
- RTL: server locale/dir (Paraglide), logical properties, flip directional icons only,
  local Fontsource, verify 360px light/dark RTL+LTR.
- Language toggle (Zeyad, 2026-12-25, permanent): never use a language-switch icon
  (EN/عربي glyph). Text-only capsule EN/عربي with no icon.
- i18n gate: every visible string via Paraglide `m.*()` (ar+en keys together);
  `pnpm run check:i18n` in CI fails on hardcoded ar/en copy in routes/features,
  key/placeholder drift, unknown m.* keys. Rules: docs/i18n.md. Never widen its
  allowlist to silence it — add message keys.
- Concurrency: no read-then-write guards; conditional claims in SQL, version CAS,
  idempotency keys with fingerprint, atomic counters, auth fail-closed, tenant from
  session only. Simultaneous-request tests are a release gate with numbers.
- No service requiring manual signup/keys in the base; optional adapters degrade
  declared, never crash. No secrets in code. wrangler is the default deploy;
  Alchemy is optional and documented (`alchemy.run.ts`, `deploy:alchemy`) for
  teams that want infrastructure-as-code — never a requirement to run/rebuild.
- CI gates: vp check, svelte-check, arch, unit/concurrency, build, check:assets, gitleaks, e2e axe.
- Images (docs/assets.md): import raster plainly — vite-imagetools auto AVIF/WebP/JPEG
  srcsets + dimensions via ResponsiveImage; never base64-inline, never reject a source
  image; check:assets gates build output only (chunk/data-uri/emitted-image limits).
- P0 examples/core (2026-12-26): booking+store are deletable examples
  (docs/examples.md); manual payments, WhatsApp wa.me+reminder claim, money
  piasters, timezone slots, state machines, public tenant /t/[slug], light
  CRM are core. Screenshot never activates a payment. Effect package audit
  in docs/effect.md — core only, no sleeping packages.
- Components (2026-12-26): all 66 official shadcn-svelte components +
  responsive-image in src/lib/components/ui (registry style nova via
  scripts/install-shadcn-registry.mjs; combobox/date-picker/data-table/
  typography are docs compositions). One UI library only — Cinder was
  evaluated and NOT adopted (docs/design-system.md); manifest instead
  (docs/components-manifest.json, WebMCP sahlkit_list_components).
- RTL gate (Zeyad, strict): a component/library enters only with native
  Arabic/RTL actually tested — Arabic story per component, no physical
  classes, cn-rtl-flip directional icons, tests/rtl-components.test.ts +
  pnpm run test:rtl (every story 360px RTL). Failing = ideas only.
- Observability: evlog wide events + Axiom drain (AXIOM_API_KEY +
  AXIOM_DATASET); console-only degraded without keys, never crash boot,
  redact before drain (docs/observability.md).
- Testing: MSW at the network boundary (tests/mocks, Storybook loader),
  Playwright visual baselines (binary — real git only, not text
  connector), trace/screenshot/video retain-on-failure + failure dossier.
- Performance (speed-engineer, essential 2026-12-26): profile in
  docs/performance.md (tier S default); FK + organization_id lead an index
  on every table, every list query server-limited, no awaited read in a
  loop (claim UPDATEs exempt), images via asset pipeline, TanStack Query
  staleTime per data class (money/stock never cached), skeleton/empty/
  error part of done. `pnpm run check:perf` is a CI + pre-push gate;
  exceptions need `// perf-allow: <reason>`.
- Identity per project (2026-12-26): 8 presets (brand hue/fonts/spacing/
  radius/shadow) in scripts/identity-presets.mjs; src/identity.css is the
  only look file, app.css maps tokens only. Preview at /identity +
  Storybook Identity/Preview. Contrast AA light+dark gate
  (pnpm run check:identity, tests/identity.test.ts); spacing capped
  0.25rem (above overflowed RTL stories). Docs: docs/identity.md.
- Stitch workflow (Zeyad, 2026-12-27, basic step): before building any UI,
  for existing projects give Stitch the live working site itself as the
  reference, plus the PRD, user flows per role, and Muse-generated project
  assets/icon generously first; generate ALL pages mobile+desktop,
  dark+light, every state, and full Arabic RTL + English LTR (text-only
  EN/عربي toggle, every string via Paraglide at implementation,
  check:i18n green); review against the need (no old/duplicate);
  then copy Stitch `DESIGN.md` verbatim into the repo — mandatory, not
  optional. If Stitch exports code, take that code as the implementation
  base together with `DESIGN.md` and save both in the repo (export kept
  as-is in a reference folder, e.g. `docs/design/stitch-export/`).
  Template is a space for creativity, not a restriction.
  Full method: docs/stitch-workflow.md.
- Native animation + fast routing (Zeyad, 2026-12-27): page transitions use
  the View Transitions API — header/bottom-nav are named persistent chrome
  (held still), only page content animates ~280ms, active bottom-nav pill
  morphs via shared view-transition-name, theme circle reveal from toggle,
  reduced-motion respected; a failed/skipped transition never blocks
  navigation. Bottom nav active state = aria-current + pill, matched by
  isActivePath (home exact, sections own subroutes, sibling flows via
  match[]) — never exact-pathname-only, never template-leftover hrefs.
  Routing cache: preload-code=viewport + preload-data=tap (mobile has no
  hover), TanStack Query staleTime 30s/gcTime 5m/no refetch-on-focus.
- Typography/admin (Zeyad, 2026-12-27): semantic type roles only
  (docs/design-system.md) — admin/data UI 12–32px band, body-sm 14px,
  page-title clamp 22–24px, KPI clamp 26–32px, Arabic leading 1.8;
  display clamp max 4.5rem for marketing only. No ad-hoc text-3xl+
  in admin, no 12px body copy. tests/typography.test.ts guards it.
- Stitch system (2026-12-27): translate DESIGN.md whole — Cairo
  400/600/700/800 + Instrument Sans Fontsource only, exact type-* scale,
  one radius scale sm6/DEFAULT10/md12/lg16/xl24 (controls md, cards lg,
  modals xl, chips full; no rounded-2xl/3xl in ui), signature patterns
  ProductPanel/AppointmentCard/StatusChip/ChatBubble in
  src/lib/components/patterns + Arabic/English light/dark stories.
  tests/design-system.test.ts is the gate.
- UI quality floors (Zeyad, 2026-12-28): identity is per project
  (src/identity.css only); quality is template-wide and measurable —
  display >=32px mobile, body >=14px, nothing below 12px label role,
  headings carry type-* roles, tokens not raw colors, logical
  properties only, full-bleed hero/>=3 sections/py>=12 rhythm, touch
  > =44px, bottom nav <=4, one search, text-only EN/عربي.
  > `pnpm run check:ui` is a CI + pre-push gate; runtime computed-style
  > measurements in e2e/screens.spec.ts. Reference-first workflow, no
  > new tool/layer until phone-approved: docs/ui-quality.md.
