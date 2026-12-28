# Architecture — modular monolith, SPA by default

One project, one deploy: SvelteKit SPA (`ssr = false` in
`src/routes/+layout.ts`) + Hono/oRPC API + Better Auth in the same
Worker. No microservices, no separate backend by default. SEO: a
marketing page may set `prerender = true` individually; app pages don't.

## Modules

- Frontend: `src/lib/features/<module>/` — imported only through its
  public `index.ts` (enforced by `pnpm run check:arch`). Inside a module:
  components, hooks, and domain/services/infra only if it truly needs them.
- Backend: `src/lib/server/services/<module>.ts` (items, members, crm,
  manual-payments, notifications, whatsapp, examples/booking|store…).
  Modules never import sibling modules; they share only the kernel
  (`tenant`: auth context, RBAC, audit), the event path
  (`notifications`/`outbox`), and pure `src/lib/domain`. Composition
  happens in `src/lib/server/api/router.ts` — the only place modules meet.
- One database; each module owns its tables in
  `src/lib/server/db/schema.ts` and writes only its own. Cross-module
  effects go through events/outbox, never direct table writes.
- `shared/` stays small: the oRPC contract and types both sides need.

## Add a module

1. `src/lib/features/<name>/index.ts` exporting its public surface.
2. Backend service file + its tables + procedures in the router/contract.
3. Tests: unit + simultaneous-request race for anything scarce/money.
   Extracting a module later = move its folder, service, and tables behind
   the same public interface; no rewrite of callers.
