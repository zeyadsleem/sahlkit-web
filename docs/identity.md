# Identity per project — not one Bootstrap look

> **Optional starting examples only (2026-12-28):** presets are a
> neutral starting point, not the template identity. A real project
> gets its tokens from its Stitch DESIGN.md via
> `scripts/stitch-translate.mjs` (see root `DESIGN.md`).

Every new project gets its own identity: brand color, fonts, spacing/density,
corner radius, and shadow style — like `shadcn create`, but Arabic/RTL-first
and contrast-gated. Components never change; they read tokens only, so
switching identity cannot break RTL or layout.

## Presets (8)

| Preset     | Look           | Radius   | Spacing | Fonts                   | Shadow |
| ---------- | -------------- | -------- | ------- | ----------------------- | ------ |
| `sahl`     | teal (default) | 0.625rem | 0.25rem | Cairo + Instrument Sans | soft   |
| `layl`     | indigo night   | 0.625rem | 0.25rem | Cairo + Instrument Sans | lifted |
| `ward`     | rose           | 1.25rem  | 0.25rem | Cairo + Instrument Sans | soft   |
| `raml`     | amber sand     | 0.5rem   | 0.25rem | Cairo + Instrument Sans | flat   |
| `bahr`     | deep blue      | 0.375rem | 0.23rem | Cairo + Instrument Sans | flat   |
| `zaytun`   | olive          | 0.875rem | 0.25rem | Cairo + Instrument Sans | soft   |
| `banafsaj` | violet         | 1.125rem | 0.24rem | Cairo + Instrument Sans | lifted |
| `hajar`    | slate, compact | 0.25rem  | 0.22rem | Cairo + Instrument Sans | flat   |

Fonts are local Fontsource only (Cairo 400/600/700/800 + Instrument Sans 400/500/600/700, the Stitch type system) —
no Google Fonts, no layout shift. Add a font package first if a project
needs another Arabic face, then point the tokens at it.

## Preview before you commit

- In the template: open `/identity` — an admin-like page to switch presets
  and drag hue / radius / spacing, change fonts/shadows, toggle dark, and
  see real Button/Card/Badge/Input/Switch/Alert/Table components react.
  It prints the exact apply command.
- In Storybook: `Identity/Preview` story (same component).

## Apply

```bash
pnpm run identity -- --list
pnpm run identity -- --preset layl
pnpm run identity -- --preset ward --radius 0.75rem --spacing 0.24rem
pnpm run check:identity   # WCAG AA contrast gate, light + dark, all presets
```

This writes `src/identity.css` — the only file a project edits for its look.
`src/app.css` only maps tokens to Tailwind utilities (`--color-*`,
`--spacing`, `--font-*`, `--radius-*`, `--shadow-soft`).

At scaffold time:

```bash
npx create-sahlkit my-shop --preset ward --radius 0.75rem
# mobile too: identity.json (primary/radius/spacing) is rewritten
```

## Safety gates (why it does not break)

- **Contrast:** every preset passes WCAG AA (≥4.5) for foreground/background,
  card, popover, primary, secondary, muted, accent, and sidebar pairs in
  **both** light and dark — `tests/identity.test.ts` + `check:identity`.
  Dark is customized per hue, not inverted.
- **RTL:** tokens contain no physical properties; spacing is capped at
  0.25rem because above 0.25rem overflowed 5 stories at 360px RTL (caught by
  `pnpm run test:rtl`, fixed by capping). Radius scale derives from one
  `--radius` (xs→3xl), so corners stay consistent.
- **Sync:** generated preset files must match the generator
  (`scripts/identity-presets.mjs` is the single source); the test fails on drift.

## Custom identity

Edit `src/identity.css` tokens directly for a one-off brand, or add a preset
in `scripts/identity-presets.mjs` (hue + accentHue + font + radius + spacing

- shadow) and run `pnpm run identity -- --preset <name>` to regenerate.
  Keep lightness values from an existing preset when changing hue — that is
  what keeps contrast AA.
