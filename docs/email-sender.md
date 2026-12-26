# Production email sender — verified domain, never the shared dev sender

Email is optional and never blocks the app: `EMAIL_MODE=log` (default, no
keys) queues to the outbox and the drainer marks rows `skipped` — honestly
never "delivered". Real delivery is `EMAIL_MODE=resend` + `RESEND_API_KEY`

- a production sender, drained durably by the Cron Trigger every
  5 minutes (`wrangler.jsonc` `triggers.crons` → scheduled handler →
  secret-guarded `POST /api/internal/outbox-drain`), with opportunistic
  draining after requests and the admin drain button as backups.

## The production sender rule (enforced in code)

With `ENVIRONMENT=production`, `src/lib/server/adapters/email.ts` refuses
to send — degrading to log with a named reason, outbox row `skipped` —
when `EMAIL_FROM` is missing, malformed, or on an unverified domain
(`resend.dev`, `*.example.*`, `.invalid`, `.local`).

Why: Resend's shared `onboarding@resend.dev` sender only delivers to the
Resend account owner's own address. Shipping it as the production default
would silently drop password resets and invites for every real user while
the API still answers 200. In development it stays the zero-key default.

## Setup (once, ~10 minutes, free tier is enough to start)

1. In Resend, add your domain (e.g. `mail.yourdomain.com` or the root
   domain) under **Domains** and publish the DNS records it shows:
   - **SPF** (TXT) authorizing Resend to send for the domain.
   - **DKIM** (CNAME/TXT records) so receivers can verify signatures.
   - **DMARC** (TXT at `_dmarc`) — start with `p=none` and a reporting
     address, tighten to `quarantine`/`reject` after a clean week.
     Wait until Resend shows the domain **Verified**.
2. Create a Resend API key scoped to sending only.
3. Configure the Worker (secrets never in code or git):

```bash
pnpm exec wrangler secret put RESEND_API_KEY
# wrangler.jsonc vars: "EMAIL_MODE": "resend",
#                      "EMAIL_FROM": "SahlKit <no-reply@yourdomain.com>"
pnpm deploy
```

`EMAIL_FROM` format: `Display Name <address@verified-domain>` (a bare
address also works). The address does not need a real mailbox, but use a
monitored `reply-to` story for humans: password-reset mail that bounces
or gets replies nobody reads is a support incident. Keep the sending
subdomain separate from your main domain if you also send marketing mail,
so reputation problems stay isolated.

4. Verify end to end before announcing: request a password reset for a
   real external mailbox, confirm arrival (check spam + the
   `Authentication-Results` header shows `spf=pass dkim=pass dmarc=pass`),
   and watch the outbox row settle as `sent` (admin panel / DB), not
   `skipped`/`dead`. A `skipped` row with an `EMAIL_FROM …` reason means
   the sender rule above rejected your configuration — fix the config,
   do not bypass the rule.

## Failure semantics

- Provider HTTP errors retry with bounded exponential backoff
  (5 attempts) then `dead`, payload cleared; the claim/lease in
  `services/outbox.ts` makes concurrent drains (cron + opportunistic +
  admin) send each row at most once.
- Misconfiguration (missing key/sender) is `skipped` with the reason in
  `last_error`, never retried into `dead` and never claimed delivered.
- Bounce/complaint webhooks are not wired yet; until they are, monitor
  the Resend dashboard and treat hard bounces as address-quality signals
  manually. Wiring the webhook (signed, idempotent) is the documented
  next step before high-volume sending.
