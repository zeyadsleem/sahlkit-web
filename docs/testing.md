# Testing

Run what the change touches; release needs all of it green with numbers.

- `pnpm run test` — unit + concurrency (simultaneous-request races),
  integration (real Hono/oRPC/Better Auth, tenant isolation, RBAC,
  idempotency replay vs conflict, CAS), contract (every procedure has
  schemas; no tenant id accepted from clients), acceptance (product
  floors: text-only toggle, password policy, piasters, atomic booking/
  stock), MSW at the network boundary, RTL component checks.
- `pnpm run check` (svelte-check), `pnpm run check:arch`,
  `pnpm run check:ui`, `pnpm run check:i18n`, `pnpm run check:perf`,
  `pnpm run build`.
- `pnpm run test:e2e` / `test:e2e:screens` — Playwright 320/360/1280 ×
  ar/en × light/dark: dir/lang, no horizontal overflow, axe zero
  critical/serious, screenshot per cell. `pnpm run test:visual` for
  baselines (binary PNGs: real git only, not the text connector).
- `pnpm run storybook:build` + `pnpm run test:rtl` — every kept
  component renders Arabic RTL at 360px without overflow.
- Failures keep trace/screenshot/video; `pnpm run e2e:dossier` summarizes.

Concurrency rule: booking/money/stock/auth flows prove two simultaneous
requests → exactly one winner, no duplicate side effects. Report numbers.
