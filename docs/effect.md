# Effect TS in SahlKit (example + skill notes)

Decision (2026-12-25): Effect is core in the service/domain layer because agents
write most code — typed errors and composition beat ad-hoc try/catch. Boundaries
stay Zod/oRPC: the contract, client and UI never see Effect.

## Pattern used here

```ts
// services return Effect<T, ServiceError>
export const createItem = (db, tenant, input) =>
	Effect.gen(function* () {
		yield* requirePermissionEffect(tenant, 'items:write');
		return yield* toEffect(() => createItemImpl(db, tenant, input));
	});

// boundary (oRPC router) runs it once and maps typed errors
const exit = await Effect.runPromiseExit(effect);
if (Exit.isSuccess(exit)) return exit.value;
throw mapError(Cause.squash(exit.cause));
```

- Typed failures live in `src/lib/domain/errors.ts`: `ForbiddenError`,
  `NotFoundError`, `ConflictError`, `StaleError`, `InvalidError`,
  `UnauthorizedError`, `RateLimitedError` — each with a literal `_tag` and a
  stable `code`. Services return `Effect<T, ServiceFailure>` (the union);
  the oRPC boundary maps codes exhaustively to status codes. Tests assert on
  `_tag`/`code`, never message strings.
- `toEffect` wraps promise/DB work, preserving ServiceError, wrapping unknowns.
- Tests: `Effect.runPromise(service(...))`; failure cases assert on the error code.

## Bundle honesty

Effect is imported only under `src/lib/server/**` (+ admin page server load), so
client assets contain 0 Effect code (verified by grep on build output). The Worker
upload measured 4,706 KiB / 927 KiB gzip total (2026-12-25, incl. Effect + Better Auth plugins + TanStack Charts SSR) —
inside Cloudflare free-tier script limits, but it is real weight: keep Effect
server-side, import from 'effect' root only in services, and re-measure
(`wrangler deploy --dry-run`) when adding Effect modules (unused @effect/platform-* were removed 2026-12-25).

## Skills

Pin official Effect skills/docs to the installed major (effect ^4) before use;
do not copy v3 patterns blindly. Same rule as other stack skills: version-locked,
tested against this template's build.

## Official Effect packages audit (2026-12-26)

Installed: `effect@4.2.2` (core) — used in every service (`Effect.gen`,
typed `ServiceFailure` channel, `Effect.retry` + `Schedule.recurs` bounded
retry for unique-amount allocation in manual payments, `runPromiseExit` at
boundaries). No other Effect package is installed, deliberately:

| Package                                | Latest          | Peer `effect`             | Decision                                                                                                                                                                                                                       |
| -------------------------------------- | --------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@effect/platform`                     | 0.97.2          | `^3.22.2`                 | **Rejected**: incompatible with effect 4.x; Hono/SvelteKit already cover HTTP/FS needs on Workers                                                                                                                              |
| `@effect/sql` (+ sqlite drivers)       | 0.52.1          | `^3.22.1`                 | **Rejected**: incompatible; Drizzle + D1 is the data layer, guards live in SQL                                                                                                                                                 |
| `@effect/rpc`                          | 0.76.2          | `^3.22.1`                 | **Rejected**: incompatible; oRPC+Zod is the typed contract (shared with mobile)                                                                                                                                                |
| `@effect/workflow` / `@effect/cluster` | 0.19.1 / 0.60.2 | `^3.22.1`                 | **Rejected**: incompatible + heavy; outbox claim/lease covers durable steps at template scale                                                                                                                                  |
| `@effect/ai`                           | 0.37.0          | `^3.22.0`                 | **Rejected**: incompatible; AI layer is opt-in Workers AI / AI SDK per SAHLKIT.md §8                                                                                                                                           |
| `@effect/vitest`                       | 4.2.2           | `^4.2.2`, `vitest >=5 <6` | **Not adopted**: template tests run on vite-plus (`vp test`, bundled Vitest 5.1.2) with no standalone `vitest` dependency; adding one only for `it.effect` sugar = sleeping weight. Revisit if tests move to standalone Vitest |
| `@effect/platform-node` etc.           | 4.2.2           | `^4.2.2`                  | **Not adopted**: Node-only runtime pieces; target is Cloudflare Workers                                                                                                                                                        |

Rule: a package enters `package.json` only when code imports it and a test
proves it; re-audit peers on every Effect major bump. Note v4 renames
(e.g. `Effect.catchAll` → `Effect.catch`) — pin patterns to installed major.
Alchemy stays optional/documented (`alchemy.run.ts`, `deploy:alchemy`);
wrangler is the default deploy path.
