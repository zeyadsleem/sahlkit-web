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
- Components (2026-12-28 restructure): the template is an ENGINE, not a
  look. Design authority is each project's Stitch DESIGN.md + exported
  code; `scripts/stitch-translate.mjs` turns it into src/identity.css
  tokens + a JSON report naming anything unrecognized. Keep ONLY ui
  components the template's own screens actually import (measured
  2026-12-28: alert/badge/button/card/input/label/responsive-image/
  select/skeleton/switch), each with an Arabic RTL story. Storybook is
  a verification harness for a project's own components, never an
  imposed catalog. Promotion rule: a component enters the template only
  after succeeding in a real project + Zeyad's phone approval. One UI
  library for behavioral primitives (UI SDK/Bits UI), Lucide only;
  manifest (docs/components-manifest.json, WebMCP sahlkit_list_components)
  lists exactly the kept components.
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
- Identity per project: src/identity.css is generated from the
  project's Stitch DESIGN.md by stitch-translate; the 8 presets in
  scripts/identity-presets.mjs are optional starting examples only.
  Contrast AA light+dark gate (pnpm run check:identity). Root DESIGN.md
  is neutral guidance; docs/design/stitch-export/DESIGN.md is a labeled
  example. Docs: docs/identity.md, docs/design-system.md.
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
- UI quality floors (Zeyad, 2026-12-28): universal floors only —
  text >=12px, body >=14px, tokens not raw colors in page code, RTL
  logical properties, touch >=44px, bottom nav <=4, one search,
  text-only EN/عربي, dark-token parity, contrast AA, zero overflow,
  full ar/en i18n. `pnpm run check:ui` is a CI + pre-push gate.
  Font family, radius scale, exact type scale, hero composition and
  section rhythm are the project DESIGN.md's decisions, verified by
  visual comparison vs its Stitch screens (360/1280, ar/en, dark/light,
  numbered differences) — never template law. docs/ui-quality.md.
- UI UX Pro Max before AND after design (Zeyad, 2026-12-28, mandatory
  twice): (1) before Stitch, generate the proposed design system with
  `--design-system --rtl --persist` (Master + page overrides) from the
  PRD/flows and feed it to Stitch with the assets; (2) after Stitch,
  critically review screens + DESIGN.md against that system and the
  skill checklist (contrast, touch, states, anti-patterns, RTL,
  responsive), recording numbered differences and accept/reject
  decisions, then review again after implementation on screenshots
  with check:ui/check:i18n before delivery. The skill is design
  guidance, never authority: project identity, Stitch DESIGN.md and
  Zeyad's rules (local Fontsource, Lucide only, text-only EN/عربي,
  one-language brand, full-width hero) win every conflict. Pinned
  reference, not vendored, no global install. Full method:
  docs/ui-ux-pro-max.md.
- Unslop checklist (gokhan @gkurttech, Zeyad 2026-12-28): no colored
  left card/alert borders, no nested modals, whole-row click instead
  of small View buttons, plus delete surplus text/badges, plain copy,
  no layout shift, one unified skeleton. Full list with
  existing-vs-new marks: docs/ui-quality.md + docs/ui-ux-pro-max.md.
