# Performance — speed-engineer rules

Adopted 2026-12-26 (Zeyad): the `speed_engineer` skill is essential in
SahlKit and every project built on it. Five areas AI usually forgets —
indexes/N+1, pagination, images, caching, skeleton loading — sized to the
project tier, evidence before/after, no over-engineering.

## Performance profile

- Tier: **S** (template default, decided 2026-12-26)
- Expected users (6 months): < 1,000 per tenant deployment
- Biggest growing tables: `audit_log`, `notification`, `outbox`,
  `booking`, `shop_order` (~< 100k rows/year at tier S)
- Freshness needs: booking/stock/money exact (never cached); dashboards
  within a minute; public tenant page mostly static
- Images: many when the store example is kept (asset pipeline mandatory)
- Infra budget: free tier only (Cloudflare D1/Workers); no Redis, no paid
  image CDN, no service requiring manual signup/keys in the base
- Always use the `speed_engineer` skill when touching DB queries/schema,
  lists, data fetching, images or loading states.

A project that outgrows tier S updates this profile in the same change
that adds M-tier machinery (keyset pagination, composite indexes from
`EXPLAIN QUERY PLAN`, tagged HTTP revalidation). L-tier (shared cache,
read replicas) needs measured evidence first.

## Rules (tier S baseline, always)

1. **Indexes/N+1** — SQLite/D1 does not index FKs automatically: every FK
   and every filtered/sorted column gets an index via migration, and
   `organization_id` (tenant filter, our RLS-equivalent) leads an index on
   every app table. Related data in one query (join / `inArray` batch);
   no awaited read inside a loop. Conditional-claim UPDATEs in loops are
   the concurrency pattern, not N+1. Select only needed columns on wide
   tables.
2. **Pagination** — every list query has a server-enforced `.limit(`
   (default ≤100, hard caps in code), stable order, id tie-breaker for
   cursor lists. Filter/search on the server; never download a table to
   filter in JS. Keyset pagination at tier M for feeds/big tables.
3. **Images** — solved by the asset pipeline (`docs/assets.md`): plain
   import auto-converts to AVIF/WebP/JPEG srcsets with dimensions, lazy
   below the fold, hero priority. Never reject a source image; the gate
   fails only on unsuitable output.
4. **Caching** — TanStack Query `staleTime` per data class; public data
   HTTP-cacheable with an invalidation path; per-user data client-cache
   only; money/stock/booking state never cached. Mutation → query
   invalidation is the default invalidation.
5. **Loading UX** — skeleton (matching final layout) / empty / error on
   every async view; independent requests in parallel, no waterfalls;
   mutation buttons pending + disabled; no UI success before the server
   confirms.

## Gate

`pnpm run check:perf` (CI + pre-push) statically fails on: FK or tenant
column without a leading index/unique/PK; list `select … from` with no
`.limit(` (aggregates exempt); awaited `.select(` inside a loop body.
Justified exceptions carry `// perf-allow: <reason>`. Bare `.select()`
(select \*) is a reported warning count.

First run (2026-12-26) found and fixed 12: 9 missing FK/tenant indexes
(migration `0003_perf_indexes.sql`), 2 unlimited list queries and 1 N+1
read in the store example checkout (now one batched `inArray` join).
