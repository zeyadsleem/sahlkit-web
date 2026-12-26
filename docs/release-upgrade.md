# Release & upgrade contract — SahlKit Web template

What a release promises, what an upgrade may assume, and the exact steps
to move a project built on this template to a newer template version
without losing accounts, data, or the ability to roll back.

## Versioning

- The template follows SemVer on `package.json` `version`, tagged
  `vX.Y.Z` in git. Pre-1.0 (`0.x`): minor = may contain breaking changes
  (each one named in the changelog with its migration step), patch =
  fixes only.
- Every release ships a changelog entry listing: contract changes, DB
  migrations added, env variables added/removed, behavior changes, and
  the exact upgrade steps when they differ from the default flow below.
- A release is cut only when all gates are green on the tagged commit:
  `vp check`, svelte-check, `check:arch`, unit/concurrency/contract/
  acceptance tests, build, `check:assets`, `check:perf`, Playwright
  (360px RTL + axe + visual), and a live deploy verified on the real
  URL (landing, login, one authenticated page, `/api/health`).

## Compatibility contract (what upgrades must not break silently)

1. **API contract** (`src/lib/shared/contract.ts`): additive only within
   a minor — new procedures, new optional input fields, new output
   fields. Removing/renaming a procedure or field, tightening an input,
   or changing an output shape is breaking (major, or minor pre-1.0 with
   a named migration). Output schemas are discriminated where states
   differ (e.g. billing `hosted` requires `checkoutUrl`); never widen
   them back to optional-everything.
2. **Database**: migrations are additive and idempotent — `CREATE TABLE/
   INDEX IF NOT EXISTS`, guarded `ALTER … ADD COLUMN` (PRAGMA-checked in
   `bootstrap.ts`). A migration never drops or rewrites existing rows,
   never renames a column in place, and existing accounts/sessions keep
   working untouched. Destructive changes need a new table + backfill +
   a later cleanup release, in that order.
3. **Env**: variables are only added with safe defaults; removing or
   renaming one is breaking and must be announced with the old name kept
   working for one release. `ENVIRONMENT=production` semantics
   (fail-closed auth, production email sender) never weaken in a patch.
4. **Auth**: Better Auth plugin additions are additive (nullable/defaulted
   columns). Changing session lifetime, password policy minimums, or
   trusted-origins behavior is a named behavior change, never a patch.
5. **Outbox/notifications**: row types are additive; the drainer treats
   unknown/unrenderable rows as `dead` with payload cleared, so a
   downgrade cannot resurrect invite tokens. Payloads are cleared on
   settle in every version.
6. **Deletable examples** (`services/examples/`, `/examples`): not part
   of the contract. Upgrades may change or remove them; projects that
   kept them own the diff.
7. **Dependencies**: `package.json` and `pnpm-lock.yaml` move together —
   every specifier in `package.json` equals the lockfile importer
   specifier (gated for evlog in `tests/production-hardening.test.ts`;
   `pnpm install --frozen-lockfile` must succeed in CI). No dependency
   is added dormant: it is imported and used, or it is not added.

## Upgrade flow (project built on the template)

1. Read the changelog for every version between yours and the target;
   note contract/env/migration items.
2. Back up first: D1 export (`wrangler d1 export`) or Time Travel
   bookmark, plus a git tag/branch of the current live commit. Deploys
   are live-first, GitHub second — know which commit is actually live
   before touching anything.
3. Apply the template diff in a branch. Files you customized (branding,
   routes, domain services) merge by hand; template-owned files
   (`src/lib/server/{env,auth,observability}.ts`, adapters, `csp.ts`,
   scripts, CI) should take the new version wholesale unless the
   changelog says otherwise.
4. Set any new env vars (production: check `ENVIRONMENT`,
   `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `EMAIL_FROM` per
   `docs/security.md` + `docs/email-sender.md`) **before** deploying —
   fail-closed means a missing var is a down site, by design.
5. Run the full gate list above locally, then deploy to a preview/
   staging Worker with a copy of production data shape; verify login,
   password reset delivery, outbox drain (cron or admin button), and
   one money/booking flow if you use them.
6. Deploy production (`pnpm deploy`), verify live (health, landing,
   login, admin), watch logs for `server.error` / CSP violations /
   outbox `dead` rows for one cron cycle (5 minutes) minimum.
7. Push the exact deployed commit to GitHub in the same session so live
   and repo never drift; record the version in your project notes.

## Rollback

- Code: `wrangler rollback` (or redeploy the previous tagged commit).
  Because migrations are additive, old code runs against the new schema.
- Data: D1 Time Travel restore to the pre-upgrade bookmark — only with
  a named incident, since it discards writes after the bookmark.
- Env: removing `ENVIRONMENT=production` to "fix" a fail-closed deploy
  is forbidden; fix the missing variable instead. The one exception is
  a documented emergency with a same-day follow-up to restore it.
- A rollback is itself a release: note what failed, keep the failing
  version's changelog item open, and do not re-deploy it unchanged.

## Support window

Only the latest minor receives fixes pre-1.0. Security fixes (auth,
tenant isolation, money guards, CSP promotion) land as patches on the
latest minor and are named as security fixes in the changelog.
