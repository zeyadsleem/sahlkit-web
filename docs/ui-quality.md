# UI quality — measurable rules (template, not one project)

Zeyad, 2026-12-28: the template must produce the good result, but it
must not become one project's identity. So SahlKit splits the two:

- **Identity = per project.** Hue, fonts, radius, shadows live only in
  `src/identity.css` (8 presets, `docs/identity.md`). A new project
  changes tokens, never components.
- **Quality floors = template.** The numbers below hold for every
  project, whatever its identity. `pnpm run check:ui`
  (`scripts/check-ui-quality.mjs`) fails CI/pre-push on any violation
  and prints the measured values. Exceptions need
  `// ui-quality-allow: <reason>` on the same line — data values only
  (color-picker defaults, shadow presets), never design decisions.

## The floors (all enforced)

| Rule                  | Floor                                                                                                   | Why (regression it prevents)       |
| --------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Display type (mobile) | `type-display-lg` ≥ 32px, ≥48px ≥640px                                                                  | small/shrunk hero headings         |
| Body type             | `type-body-md` ≥ 14px                                                                                   | tiny body copy                     |
| Smallest text         | label role 12px; no `text-xs`, no arbitrary `text-[Npx]` in page/feature/pattern code                   | ad-hoc sizes, unreadable meta      |
| Headings              | h1/h2 carry a `type-*` role, never `text-xl…6xl` jumps                                                  | unbalanced admin/marketing sizes   |
| Colors                | tokens only in page code; no raw hex/rgb/hsl/oklch                                                      | identity bypass, half-themed pages |
| Dark parity           | every light identity token exists in `.dark`                                                            | dark mode as inverted afterthought |
| RTL                   | logical properties only (`ms/me/ps/pe`, `text-start/end`); no `ml/mr/pl/pr`, `text-left/right`          | broken mirroring                   |
| Hero                  | full-bleed section, exactly 1 h1, ≥3 sections, ≥2 h2                                                    | boxed hero, thin landing           |
| Hero image            | `ResponsiveImage` with `priority` + `sizes` + alt; separate mobile/desktop crops per project            | one crop stretched everywhere      |
| Section rhythm        | landing sections `py-12` (48px) minimum                                                                 | compressed, airless pages          |
| Touch                 | default button ≥44px (`min-h-11`), bottom-nav ≥56px (`min-h-14`)                                        | Huawei-Y5-sized targets            |
| Chrome                | bottom nav ≤4 items, exactly ≤1 global search, text-only EN/عربي toggle (no icon)                       | duplicated nav/search/name         |
| Overflow/contrast/axe | existing gates: e2e 320/360/1280 × ar/en × light/dark, `check:identity` AA ≥4.5, axe 0 critical/serious | phone-first acceptance             |

Runtime measurements (computed styles, not class names) live in
`e2e/screens.spec.ts`: h1 ≥32px at 320/360 and ≥48px at 1280, body
≥14px, primary CTA ≥44px tall, one h1, no horizontal overflow — in
every ar/en × light/dark cell, screenshot after `document.fonts.ready`.

## Workflow that keeps it good (anti translation-layer)

The 2026-12-27 failure was layers replacing good decisions
(Stitch → Storybook → MCP, each translation losing something). Rules:

1. **Reference first:** the best existing/live version is the visual
   reference. New tools verify coverage; they do not replace a
   composition that already works.
2. **Tokens → patterns → pages:** translate a design whole (fonts with
   weights, type scale, radius scale, spacing) into tokens, add
   signature patterns with ar/en × light/dark stories, then build pages.
   Colors-only transfer is a defect, not a theme.
3. **Freeze tools while judging:** no new library/layer until the
   current result is approved on a real phone (360px, ar+en, dark+light).
4. **Compare side by side:** implementation screenshot vs reference at
   360 and 1280 before claiming a match; update visual baselines to the
   real page, never template leftovers.
5. **Numbers in the report:** sections, type sizes, py rhythm, overflow
   count, axe count — "looks good" is not a gate result.

## Per-project checklist (copy into the project PRD)

- [ ] Identity preset chosen/customized in `src/identity.css` only
- [ ] Hero image: separate mobile (portrait) + desktop (landscape) crops
- [ ] Signature pattern(s) for this product in Storybook, ar/en × dark/light
- [ ] `check:ui`, `check:identity`, `check:i18n`, e2e screens all green
- [ ] Phone check by Zeyad before cutover/outreach
