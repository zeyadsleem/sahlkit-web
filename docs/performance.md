# Performance

Floors (gate: `pnpm run check:perf`, exceptions `// perf-allow: <reason>`):
index led by FK + organization_id on every table; every list query
server-limited/paginated; no awaited read in a loop (claim UPDATEs
exempt); images through the asset pipeline (docs/assets.md), never
base64-inline; money/stock never cached, other server state cached per
data class; loading/empty/error states are part of done; no layout shift
(reserve media space).

Suggestions: TanStack Query staleTime per data class, preload visible
routes, virtualize long lists, skeleton screens. Measure before adding
machinery; speed is a floor, the technique is a choice.
