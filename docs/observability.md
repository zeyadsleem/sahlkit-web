# Observability — evlog + Axiom (أساسي، degraded آمن)

**evlog** is the template's observability core (wide events), with the
**Axiom drain adapter** (`evlog/axiom`) as the standard destination.
Degraded-safe: with no keys it is console-only structured JSON
(Cloudflare Workers Logs parse it natively) and never crashes boot;
set `AXIOM_API_KEY` + `AXIOM_DATASET` (optional `AXIOM_ORG_ID`) in env /
Worker secrets and the same events also drain to Axiom. No key is ever
required to run, build, or test. `GET /api/health` reports
`checks.observability: "console" | "axiom"` (mode only, never keys).

## Shape

Every line: `ts`, `level` (`debug|info|warn|error`), `event`, and where
known `request_id`, `route`, `method`, `status`, `duration_ms`.

```json
{
	"ts": "2026-12-26T08:00:00.000Z",
	"level": "info",
	"event": "http.request",
	"request_id": "…",
	"method": "GET",
	"route": "/admin",
	"status": 200,
	"duration_ms": 42
}
```

- Pages + `/api/auth/*` log once in `src/hooks.server.ts`; `/api/*` logs
  once in the Hono middleware (`src/lib/server/api/app.ts`). Exactly one
  `http.request` line per request.
- `x-request-id` is accepted only if short/boring (`[A-Za-z0-9._-]{8,64}`),
  otherwise minted; it is echoed on every response and available as
  `event.locals.requestId` / oRPC `context.requestId`.
- Level by status: 5xx `error`, 4xx `warn`, else `info`. Server errors log
  `server.error` with error name + scrubbed message (no stack, no PII).

## No secrets, no PII

`src/lib/server/observability.ts` redacts by key name first, then evlog
`redact: true` scrubs again before console and before the Axiom drain.
It redacts by key name
(`secret|token|password|authorization|cookie|api-key|session|email|phone|otp|credential|private`)
and scrubs email / phone / long-token shapes from free text. Routes are
pathnames with token-like segments collapsed (`/invite/:id`), never query
strings. Known deliberate exception, unchanged: the local-dev password
reset link log in `auth.ts` (dev only, never production).

## Health (deeper, still safe)

`GET /api/health` → `{ ok, service, time, checks: { api, db } }`, 503 when
the DB ping (`select 1`, 2s budget) fails. Dependency states only — no
versions, env names, counts, or driver errors. The oRPC `health`
procedure keeps its original shape for contract compatibility.

## Client errors (optional hook)

`src/hooks.client.ts` reports production 5xx client errors to
`POST /api/client-errors` (name + ≤300-char message + pathname, no query).
The server Zod-validates, scrubs again, logs `client.error`, stores
nothing, returns 204. Abuse bounds: ≤2048-byte body (413), atomic
20/min-per-IP rate limit (429 + `retry-after`), deterministic sampling via
`CLIENT_ERROR_SAMPLE_RATE` (0–1, default 1; same error always kept or
always dropped at a given rate), and a client budget of 5 reports/session
with duplicate suppression (`src/lib/client-error-report.ts`). Reporting
is fire-and-forget (`sendBeacon`) and can never throw into the page.
To disable: delete `src/hooks.client.ts`.

## Tests

`tests/observability.test.ts`: JSON shape, redaction/scrubbing, safe
routes, request-id validation, deeper health, client-error 204/400.
`tests/production-hardening.test.ts`: evlog package.json↔lockfile
specifier gate, client-error 429/413/sampling/client budget, cron
drain endpoint + scheduled-handler patch, CSP phases, fail-closed env,
hosted-payment honesty, production email sender.
