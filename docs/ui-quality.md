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
