# Stitch workflow (short)

1. **Inputs first**: PRD + user flows per role. Existing project: give
   Stitch the live working site as reference. Generate realistic assets
   and the project icon generously before designing; mobile and desktop
   images separately.
2. **UI UX Pro Max before**: proposed design system with `--rtl`, saved,
   fed to Stitch with the inputs (docs/ui-ux-pro-max.md).
3. **Stitch generates**: all pages, mobile+desktop, light+dark, every
   state (empty/loading/error), Arabic RTL + English LTR, text-only
   EN/عربي toggle, brand name in one language.
4. **Save verbatim**: copy Stitch `DESIGN.md` into the repo as-is; if
   Stitch exports code, that code is the visual implementation base, kept
   in a reference folder (e.g. `docs/design/stitch-export/`). MCP pull:
   `scripts/stitch-mcp.mjs`, batches of 16 screens, HTML saved literally.
   **Stitch owns the look, UI SDK owns the behavior** (Zeyad, 2026-12-29):
   exported HTML behavior is never hand-copied — interaction, focus,
   keyboard, dismissal and ARIA are re-implemented with UI SDK primitives
   wrapped in the project's DESIGN.md tokens
   (`src/lib/components/ui`, gate `pnpm run check:ui-sdk`).
5. **UI UX Pro Max after**: review screens + DESIGN.md against the
   proposed system and the unslop checklist (docs/ui-quality.md); record
   numbered differences and accept/reject decisions. Project DESIGN.md
   and Zeyad's floors win every conflict with the skill.
6. **Implement on the engine**: `node scripts/stitch-translate.mjs
   <DESIGN.md>` → identity tokens + unrecognized-items report. Build each
   screen from the ui wrappers (UI SDK behavior + project tokens); add a
   wrapper only when a screen actually uses it. Strings via Paraglide,
   `check:ui` + `check:ui-sdk` + `check:i18n` green, screenshots 360/1280
   ar/en light/dark compared with Stitch. No cutover without Zeyad's
   phone approval.

The template is a space for creativity, not a restriction: it supplies
engineering and floors; the look is each project's own.
