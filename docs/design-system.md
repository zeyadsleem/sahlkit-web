# Design system — shadcn-svelte + UI SDK, and the Cinder evaluation

## One UI library (standing rule)

SahlKit has exactly one component system: **shadcn-svelte** (registry
components in `src/lib/components/ui/`, adapted to the project tokens in
`src/app.css`) with **UI SDK** behaviors (`@ui-sdk/svelte`) where they are
actually used (Button, Input, Label primitives) and **Lucide** icons only.
Bits UI appears only as shadcn-svelte's own primitive layer underneath
registry components — never as a second, parallel component library.

## Cinder (@lostgradient/cinder) — evaluated, not adopted

Steve Kinney's Svelte design system Cinder (design tokens + a
machine-readable component manifest) was evaluated and **deliberately not
installed**: it is a second design system, which conflicts with the
one-UI-library rule above and would split tokens/components across two
sources of truth. What we took instead is the idea, not the library:

- **Machine-readable manifest**: `scripts/generate-component-manifest.mjs`
  scans `src/lib/components/ui/` and emits `docs/components-manifest.json`
  (name, category, source, files, story title) plus
  `src/lib/components/ui/manifest.ts` for code/WebMCP consumption.
  Regenerate with `pnpm run generate:manifest` after adding a component.
- **Safe WebMCP**: `sahlkit_list_components` (read-only) exposes the
  manifest names/categories to agents — look, never mutate.
- Tokens stay single-source in `src/app.css` (light/dark customized, not
  inverted; RTL via logical properties).

## Animation — native first, reduced-motion always

No animation library. The template's motion stack is:

| Need              | Tool                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| Enter/exit        | `svelte/transition` (`fade`, `fly`, `slide`, `scale`)                               |
| List reorder      | `animate:flip` (`svelte/animate`)                                                   |
| Value animation   | `svelte/motion` `Tween` / `Spring`                                                  |
| Utility keyframes | `tw-animate-css` (already imported in `app.css`)                                    |
| Page/theme change | View Transitions (layout: crossfade + circular theme reveal from the toggle center) |

Rules: every animation respects `prefers-reduced-motion` (media query in
CSS, `matchMedia` check before View Transitions, `motion-reduce:` variants
in components); durations stay fast (~200–300ms navigation); animation
never blocks input or hides content if it fails to run. Playwright visual
tests disable animations and emulate reduced motion for determinism.

## Component library review (2026-12-27)

Evaluated shadcn-svelte/Bits UI (adopted), Skeleton, Flowbite Svelte, Melt UI, SMUI. Keeping one UI library: shadcn-svelte on Bits UI, already Arabic RTL tested in Storybook; adding a second styled system would duplicate components and break the RTL gate. Default radius is now 0.375rem across identity presets.

## Stitch flexibility + Kinney Storybook review (2026-12-27)

Design system is tokens, not a cage: `--layout-max/--layout-gutter/
--density/--type-display/--section-y` in identity.css plus `canvas`,
`bleed`, `section-y`, `display-xl`, `density-*`, `surface-*` utilities.
Storybook toolbar globals exercise every story RTL/LTR, light/dark,
density and radius; viewports 320/360/1280; `Design System/Flexibility`
story proves the system together. Stories remain Arabic-first contract.

## Typography + admin scale (2026-12-27, Kinney review)

Semantic roles in `src/app.css`, never ad-hoc jumps: caption 12px,
meta 13px, body-sm 14px (admin/tables/forms), body 16px, lead 18px,
title 17px, heading clamp 20–24px, page-title clamp 22–24px,
KPI clamp 26–32px. Marketing display alone may reach clamp 40–72px.
Arabic admin body 15px/1.7, leading up to 1.8, body 1.65, headings 1.25–1.45. Admin pages use
`admin-shell` + `type-page-title/type-title/type-kpi/type-meta`;
no `text-3xl+` KPI/title jumps and no 12px body copy in admin.
Guarded by `tests/typography.test.ts`.

## Stitch system translation (2026-12-27)

DESIGN.md is translated whole, never colors-only: Cairo 400/600/700/800 +
Instrument Sans (Fontsource local, no other families), exact type scale
utilities `type-display-lg/md`, `type-headline-lg/md/sm`, `type-title-lg/md`,
`type-body-lg/md`, `type-label-lg/md/sm` (size/line-height/weight per
DESIGN.md, mobile steps under 640px), and ONE radius scale derived from
`--radius` (DEFAULT): sm −4 / md +2 / lg +6 / xl +14, 2xl/3xl capped at xl —
at the default `--radius: 0.625rem` exactly sm6/DEFAULT10/md12/lg16/xl24.
Controls (Button/Input/Select/Tabs) = rounded-md, cards = rounded-lg,
modals/hero panels = rounded-xl, chips/badges = rounded-full; no fixed
`rounded-2xl/3xl` in ui. Signature patterns live in
`src/lib/components/patterns` (ProductPanel, AppointmentCard, StatusChip,
ChatBubble) with Storybook `Patterns/Signature` stories Arabic/English ×
light/dark. Guarded by `tests/design-system.test.ts`.
