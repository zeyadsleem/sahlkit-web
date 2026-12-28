# UI quality — universal floors only (template is an engine, not a look)

Zeyad, 2026-12-28: the in-template design system and Storybook catalog
created limits and ruined results, so design authority moved to each
project's Stitch `DESIGN.md` + exported code (`docs/stitch-workflow.md`,
root `DESIGN.md`). The template enforces only floors that hold for
every project whatever its design. `pnpm run check:ui`
(`scripts/check-ui-quality.mjs`) fails CI/pre-push on any violation and
prints the measured values. Exceptions need
`// ui-quality-allow: <reason>` on the same line.

## The floors (all enforced)

| Rule                  | Floor                                                                                                             |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Smallest text         | ≥12px; no `text-xs`, no arbitrary size below 12px                                                                 |
| Body type             | default body ≥14px                                                                                                |
| Colors                | design tokens only in page code; no raw hex/rgb/hsl/oklch                                                         |
| Dark parity           | every light identity token exists in `.dark` (dark designed, not inverted)                                        |
| RTL                   | logical properties only (`ms/me/ps/pe`, `text-start/end`); no physical direction classes                          |
| Touch                 | default button ≥44px, bottom-nav targets ≥56px                                                                    |
| Chrome                | bottom nav ≤4 items, ≤1 global search, text-only EN/عربي toggle (never an icon)                                   |
| Overflow/contrast/axe | e2e 320/360/1280 × ar/en × light/dark, zero overflow, axe 0 critical/serious, contrast AA ≥4.5 (`check:identity`) |
| i18n                  | full ar/en, every string via Paraglide (`check:i18n`)                                                             |

## Not template law (project DESIGN.md decides)

Font family, radius scale, exact type scale above the floors, hero
composition/width, section rhythm, imagery, and component shapes.
These are verified by the visual-comparison gate against the project's
Stitch screens (screenshot vs screenshot, 360/1280, ar/en, dark/light,
differences in numbers), not by template rules. Neutral defaults ship
as a starting point and are replaceable by `stitch-translate` output
into `src/identity.css`.

## Per-project checklist

- [ ] Stitch DESIGN.md copied verbatim into the repo; screens pulled via MCP (batches of 16)
- [ ] `node scripts/stitch-translate.mjs <DESIGN.md>` run; report checked, fonts installed via Fontsource
- [ ] Patterns extracted from exported HTML into project components; Storybook stories ar/en × dark/light
- [ ] Visual comparison vs Stitch screens at 360/1280 with numbered differences fixed
- [ ] `check:ui`, `check:identity`, `check:i18n`, e2e screens green
- [ ] Phone check by Zeyad before cutover/outreach

## Unslop checklist (post-design review, Zeyad 2026-12-28)

Source: gokhan (@gkurttech) on X, "How to unslop your UI — part 1"
(10 tips); Zeyad: «هو كله هينفعنا». Applied in the after-design and
after-implementation reviews (docs/ui-ux-pro-max.md). Items marked
(existing) were already template law; (new) are explicit additions.

1. (new) No colored left borders on cards/alerts — status is shown
   by icon + label + surface, never a colored side stripe.
2. (existing) Delete surplus text; every word earns its place.
3. (new) Never nested modals — one dialog deep; a second step
   replaces the first or becomes a page/sheet flow.
4. (existing) Plain, direct UI copy; no inflated marketing voice
   inside the product.
5. (existing) Critique the design, then delete more.
6. (existing) Badges only for exceptional states, literal meaning.
7. (existing) No layout shift: reserve image/content space before
   load (dimensions/aspect-ratio, skeleton same shape).
8. (new) Whole row clickable instead of a small "View" button
   (keep a visible affordance and keyboard focus on the row link).
9. (existing) Study real apps and follow their familiar patterns.
10. (existing) One unified loading skeleton pattern per surface,
    not a different shimmer per component.
