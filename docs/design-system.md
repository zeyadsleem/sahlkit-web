# Design system

There is no template look. Each project's Stitch DESIGN.md is its design
system; `scripts/stitch-translate.mjs` turns it into `src/identity.css`
tokens plus a report of anything unrecognized. The template keeps only
the ui components its own screens import, each with an Arabic RTL story;
Storybook verifies a project's components, it is not a catalog to fill.
Manifest: docs/components-manifest.json.

Floors are in docs/ui-quality.md; identity mechanics in docs/identity.md.
Fonts, radius, type scale, and composition are project decisions.
