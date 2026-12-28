# UI UX Pro Max — before and after design

Mandatory twice (Zeyad, 2026-12-28), as guidance, never authority:
project identity, Stitch DESIGN.md, and Zeyad's floors (local fonts,
Lucide, text-only EN/عربي, one-language brand) win every conflict.

**Before**: from PRD/flows, generate the proposed design system and save
it (Master + page overrides), then feed it to Stitch with the assets:
`python3 <skill>/scripts/search.py "<product> <industry> <keywords>" --design-system --rtl --persist -p "<Project>" --output-dir "<root>"`
Note: this version rejects `--design-system --rtl` together in some
builds; if so, run generation and the RTL check separately and record it.

**After**: review Stitch screens + DESIGN.md against the proposed system
(contrast, touch, states, anti-patterns, RTL, responsive), record numbered
differences and accept/reject decisions; review again on implementation
screenshots with `check:ui`/`check:i18n` before delivery. Include the
unslop checklist in docs/ui-quality.md.

**Install (pinned reference, not vendored, never global)**: clone
https://github.com/nextlevelbuilder/ui-ux-pro-max-skill into
`.agents/skills/ui-ux-pro-max-src` and checkout commit
`336a501bafa5d34c3d91f39b45d35636d410252b` (MIT, vetted 2026-12-28:
stdlib-only Python, no network/secrets/deletion; `<skill>` =
`.claude/skills/ui-ux-pro-max` inside it). Do not use its `npx` CLI
installer: it calls GitHub, reads `GITHUB_TOKEN`, and deletes skill dirs.
