# Design — engine, not look (2026-12-28 restructure)

Zeyad's decision: putting a design system and a Storybook component
catalog inside the template created limits and ruined results. Every
implementation squeezed the approved Stitch design into the nearest
pre-styled catalog component, so composition, spacing and imagery were
lost and only colors transferred.

## The new split

- **Template = engine.** Auth/RBAC, Hono/oRPC onion, Drizzle/D1,
  TanStack Query/Table/Form/Virtual, Paraglide i18n ar/en, concurrency
  rules, CI gates, asset pipeline, behavioral primitives, the Stitch
  translator, and universal floor gates (`docs/ui-quality.md`).
- **Project = design.** Authority is the project's Stitch `DESIGN.md`
  - exported screen code. Tokens are generated into `src/identity.css`
    by `scripts/stitch-translate.mjs`; patterns are extracted from the
    exported HTML into the project's own Svelte components.
- **Storybook = verification harness** for the components a project
  actually has (states × ar/en × light/dark × 320/360/1280), not a
  catalog imposed before the design exists.
- **Promotion rule:** a component enters the template only after
  succeeding in a real project and Zeyad approving it on his phone.

## What the template keeps

Only the ui components its own screens actually import (measured by
imports across `src`, 2026-12-28: alert, badge, button, card, input,
label, responsive-image, select, skeleton, switch), each with an
Arabic RTL story. `docs/components-manifest.json` +
`sahlkit_list_components` (WebMCP, read-only) list exactly those.
One UI library rule stands: shadcn-svelte-style components on UI SDK /
Bits UI behavioral primitives, Lucide icons only — a second styled
system (e.g. Cinder, evaluated and not adopted) would split tokens
across two sources of truth.

## Tokens

Single source per project: `src/identity.css`, generated from the
project DESIGN.md (semantic tokens `--background`, `--primary`,
`--muted-foreground`, `--border`, `--ring`, … plus `--stitch-*` for
every unmapped Stitch color, so nothing is lost). Light and dark are
separately designed modes, contrast AA in both, RTL via logical
properties. Identity presets (`docs/identity.md`) remain as optional
starting examples only.

## Animation — native first, reduced-motion always

No animation library: `svelte/transition`, `animate:flip`,
`svelte/motion`, `tw-animate-css`, View Transitions (page crossfade +
circular theme reveal from the toggle center). Every animation
respects `prefers-reduced-motion` and never blocks input.
