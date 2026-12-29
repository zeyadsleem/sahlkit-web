# Design system

There is no template look. Each project's Stitch DESIGN.md is its design
system; `scripts/stitch-translate.mjs` turns it into `src/identity.css`
tokens plus a report of anything unrecognized. The template keeps only
the ui components its own screens import, each with an Arabic RTL story;
Storybook verifies a project's components, it is not a catalog to fill.
Manifest: docs/components-manifest.json.

## Stitch owns the look, UI SDK owns the behavior (Zeyad, 2026-12-29)

«القالب ياخد الفكرة ويطبقها بالـUI SDK» — the template takes the idea
from the PRD + Stitch DESIGN.md/screens/exported code, and applies it
with UI SDK:

- **Visual authority: Stitch.** Composition, identity, colors, type,
  radius and imagery come from the project's DESIGN.md and screens.
- **Behavior authority: UI SDK.** Interaction, focus management,
  keyboard, dismissal, popup placement and ARIA come from UI SDK
  primitives whenever UI SDK provides an equivalent.
- **Wrappers translate:** `src/lib/components/ui/*` wraps UI SDK parts
  and styles them with the project's identity tokens. Features and
  routes import wrappers only — never raw `<button>/<select>/<input>`,
  never hand-rolled widget roles, never `confirm()`, never hand-written
  Escape/outside-click dismissal, never direct `@ui-sdk/*` imports.
- Exported Stitch HTML is a visual reference; its behavior is
  re-implemented with UI SDK, never hand-copied.
- The template imposes no look; UI SDK imposes no project identity.

Gate: `pnpm run check:ui-sdk` (CI + pre-push) fails if an interactive
wrapper stops importing its UI SDK part, a new ui component is
unclassified, or app code bypasses the wrappers.

### Component map (measured 2026-12-29)

UI SDK wrappers (10): alert-dialog, button, checkbox, dialog, input,
label, popover, select, slider, switch — each imports its
`@ui-sdk/svelte/<name>` part and is used by a real screen.

Presentational token wrappers (5), no UI SDK behavioral equivalent:
alert (its dismiss control is the Button wrapper), badge, card,
skeleton, responsive-image (vite-imagetools picture pipeline).

Documented ready-library exceptions, not hand-rolled: toast is
svelte-sonner; tables/charts/virtualization are TanStack. Specialized
UI SDK parts (password-input, date-picker, combobox, tabs, menu,
tooltip…) enter as wrappers only when a screen actually needs them.

Floors are in docs/ui-quality.md; identity mechanics in docs/identity.md.
Fonts, radius, type scale, and composition are project decisions.
