# DESIGN.md — how a project's design enters this template

This file is **neutral guidance, not an identity**. The template is an
engine, not a look (Zeyad, 2026-12-28): it ships engineering (auth,
RBAC, Hono/oRPC, Drizzle, TanStack, i18n, concurrency rules, CI, asset
pipeline, floor gates) and a translator. Design authority belongs to
each project's Stitch design — its `DESIGN.md` plus the exported screen
code — never to a design system baked into the template.

## Per project

1. Design in Stitch from the PRD + user flows + project assets
   (full method: `docs/stitch-workflow.md`).
2. Copy the project's Stitch `DESIGN.md` verbatim into the project repo
   (e.g. `docs/design/stitch-export/DESIGN.md`) and pull every screen's
   HTML through the Stitch MCP connector in batches of 16
   (`scripts/stitch-mcp.mjs`).
3. Translate the design system into tokens, whole — colors light+dark,
   fonts, type scale, radius, spacing:

   ```bash
   node scripts/stitch-translate.mjs docs/design/stitch-export/DESIGN.md
   # -> src/identity.css + docs/design/stitch-tokens.json
   ```

   The JSON report names anything unrecognized; nothing is dropped
   silently. Install the reported font families locally via Fontsource
   (never Google Fonts) and import them in the layout.
4. Extract repeated patterns from the exported screen HTML into the
   **project's own** Svelte components, wiring interactive behavior to
   ready primitives (UI SDK / Bits UI) and data/i18n through the
   template engine. Storybook verifies those project components and
   their states (ar/en × light/dark × 320/360/1280); it is a harness,
   not a catalog imposed on the project.
5. Gate on visual comparison: implementation screenshot vs Stitch
   screen, same viewport/theme/language (360 and 1280, ar/en,
   dark/light), differences listed in numbers and fixed before
   presenting. Universal floors (touch ≥44px, contrast AA, zero
   overflow, RTL logical properties, full ar/en i18n, text ≥12px,
   body ≥14px) are enforced by `pnpm run check:ui` — see
   `docs/ui-quality.md`. Font family, radius, exact type scale, hero
   composition and section rhythm are the project's DESIGN.md
   decisions, not template law.

## Promotion rule

A component enters this template only after it succeeded in a real
project and Zeyad approved it on his phone. Until then it lives in the
project that designed it. The template keeps only the components its
own screens actually use.

## Examples, not law

- Identity presets (`docs/identity.md`) are optional starting examples.
- `docs/design/stitch-export/DESIGN.md` is a labeled example of a real
  Stitch export (used by the translator test), not this template's
  identity.
- The same principle applies to sahlkit-mobile; it is documented here
  and applied there separately.
