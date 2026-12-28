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
   Stitch exports code, that code is the implementation base, kept in a
   reference folder (e.g. `docs/design/stitch-export/`). MCP pull:
   `scripts/stitch-mcp.mjs`, batches of 16 screens, HTML saved literally.
5. **UI UX Pro Max after**: review screens + DESIGN.md against the
   proposed system and the unslop checklist (docs/ui-quality.md); record
   numbered differences and accept/reject decisions. Project DESIGN.md
   and Zeyad's floors win every conflict with the skill.
6. **Implement on the engine**: `node scripts/stitch-translate.mjs
   <DESIGN.md>` → identity tokens + unrecognized-items report. Strings
   via Paraglide, `check:ui` + `check:i18n` green, screenshots 360/1280
   ar/en light/dark compared with Stitch. No cutover without Zeyad's
   phone approval.

The template is a space for creativity, not a restriction: it supplies
engineering and floors; the look is each project's own.
