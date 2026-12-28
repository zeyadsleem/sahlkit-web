# SahlKit Web — floors, not ceilings

Principle (Zeyad, 2026-12-28): rules prevent harm, lying, or breakage only.
Taste, layout, and creative choices belong to the project. Anything below
that is not a floor is a suggestion, never a gate.

## Floors (mandatory)

- Ready libraries, actually imported; never hand-build tables/forms/
  charts/icons/auth/i18n/toasts. One UI library; Lucide icons.
- Modular monolith, one deploy: SPA (`ssr=false`) + Hono/oRPC API together;
  feature/service modules import only via public interfaces, enforced by
  check:arch (docs/architecture.md). No microservices by default.
  `pnpm run check:arch` green. Effect core in services only (docs/effect.md).
- Security: Better Auth + server-side RBAC, fail closed, tenant from session
  only, no secrets in code, no manual-signup service in the base.
- Concurrency: guards inside SQL/constraints, conditional versioned
  transitions, idempotency with fingerprint, atomic counters. No
  read-then-write. Simultaneous-request tests with numbers before release.
- Honesty: real data or labeled demo; screenshot never activates payment;
  money in integer piasters; no UI success before server confirmation.
- Arabic/English complete via Paraglide, RTL logical properties, local
  Fontsource fonts, text-only EN/عربي toggle (never a language icon).
  `pnpm run check:i18n` green (docs/i18n.md).
- UI floors only: contrast AA light+dark, touch ≥44px, text ≥12px,
  zero horizontal overflow at 320/360, dark-token parity, bottom nav ≤4.
  `pnpm run check:ui` green (docs/ui-quality.md).
- Verify before "done": check + tests + build + mobile screenshots
  (360, ar/en, light/dark). State local/live/GitHub/CI separately.
- No cutover without Zeyad's phone approval. Live first, GitHub after.

## Design workflow (short)

1. PRD + user flows per role; for existing projects, live site as reference.
2. UI UX Pro Max before design: proposed system with `--rtl`, saved
   (docs/ui-ux-pro-max.md). Assets/icon generated generously, mobile and
   desktop separately.
3. Stitch: all pages, mobile+desktop, light+dark, every state, ar+en.
   Copy DESIGN.md verbatim into the repo; exported code is the base.
4. UI UX Pro Max after design + unslop checklist on screenshots; fix,
   then implement on this engine. Project DESIGN.md wins every conflict
   with the skill or this template.
   Geometry/a11y review: `web_design_guidelines` skill (Vercel, adapted)
   - automated bounding-box gate `e2e/geometry.spec.ts`.
5. Template keeps only components its own screens import; Storybook
   verifies a project's components, it is not a catalog to fill.

## Suggestions (not rules)

Hero shape, section rhythm, radius, type scale above floors, animation
style (~280ms view transitions work well), identity presets, component
promotion after real-project success. Choose per project; justify by the
design, not by this file. Details: docs/stitch-workflow.md,
docs/identity.md, docs/performance.md, docs/testing.md, docs/security.md.
