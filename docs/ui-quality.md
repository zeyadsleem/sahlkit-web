# UI quality — floors only

`pnpm run check:ui` enforces floors, never taste: text ≥12px (body ≥14px),
identity tokens instead of raw colors in page code, RTL logical properties,
touch ≥44px, bottom nav ≤4, one search, text-only EN/عربي, dark-token
parity. Contrast AA and zero overflow at 320/360 are verified on
screenshots (docs/testing.md). Exceptions: `// ui-quality-allow: <reason>`.

Everything else — font family, radius, type scale above floors, hero
composition, section rhythm, motion — is the project DESIGN.md's decision.
Identity lives in `src/identity.css` (generated from DESIGN.md by
`scripts/stitch-translate.mjs`); compare implementation vs Stitch screens
at 360/1280, ar/en, light/dark, and list numbered differences.

Unslop review checklist (after design, on screenshots): no colored left
card borders; delete surplus text; no nested modals; plain copy; critique
then delete more; badges for exceptions only; no layout shift; whole row
clickable; follow real-app patterns; one unified skeleton.

Behavior floor: Stitch owns the look, UI SDK owns the behavior —
`pnpm run check:ui-sdk` gates it (docs/design-system.md).
