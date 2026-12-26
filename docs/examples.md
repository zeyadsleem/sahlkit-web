# P0 examples — booking, store, manual payment, CRM, public tenant

Lessons from Zeyad's previous projects (Mawid/Noor booking, Beeking store,
Wasl money guards) merged as **deletable examples** + core primitives.
Demo data is labelled demo; nothing here pretends to be production data.

## What shipped

| Piece                 | Where                                        | Guard                                                                                                                                                                                                                                               |
| --------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Booking example       | `services/examples/booking.ts`, `/examples`  | Partial unique `(org, starts_at) WHERE status='confirmed'` = atomic slot claim; cancel = conditional UPDATE (status+version); reminder row in same batch → outbox                                                                                   |
| Store example         | `services/examples/store.ts`                 | 250/500/1000g separate variant rows; cart version CAS (stale = 409); stock decrement conditional `stock >= qty` in SQL; checkout nonce unique (replay = original order)                                                                             |
| Manual payment (core) | `services/manual-payments.ts`                | Unique amount with cents (partial unique among pending) + `PAY-XXXXXX` reference; proof → `proof_submitted` only, **screenshot never activates**; approve/reject = atomic claim, reviewer must confirm received amount equals unique amount exactly |
| WhatsApp (core)       | `domain/whatsapp.ts`, `services/whatsapp.ts` | wa.me links, ar/en templates (booking/order/payment), reminder claim once/day/phone/kind via unique INSERT                                                                                                                                          |
| Money (core)          | `domain/money.ts`                            | Integer piasters everywhere, central half-up rounding, `uniqueAmountPiasters`                                                                                                                                                                       |
| Timezone slots (core) | `domain/time-slots.ts`                       | Tenant IANA tz wall clock → UTC via Intl, DST-safe, day keys                                                                                                                                                                                        |
| State machines (core) | `domain/state-machine.ts`                    | `defineMachine` for booking/order/manual-payment                                                                                                                                                                                                    |
| Public tenant (core)  | `services/public-tenant.ts`, `/t/[slug]`     | Slug + brand color + WhatsApp + products only; disabled/unknown = 404                                                                                                                                                                               |
| Light CRM (core)      | `services/crm.ts`                            | Customer per org+phone upsert, Arabic instant search, wa.me link, version CAS touch                                                                                                                                                                 |
| WebMCP                | `src/lib/webmcp.ts`                          | 7 safe read/search/navigate tools; no money/delete/send/approve                                                                                                                                                                                     |

## Concurrency numbers (tests/p0-examples.test.ts, release gate)

- 10 simultaneous bookings, one slot → **1 confirmed, 9 conflict**, 1 reminder outbox row.
- Double cancel → 1 wins; slot rebookable after cancel.
- Checkout replay (same nonce) → same order id, `replayed: true`, stock decremented once.
- Last unit, 2 simultaneous checkouts → 1 order, stock ends at 0, never negative.
- Stale cart write (old version) → stale/409.
- Double manual-payment approval → 1 approved+activated, 1 stale; rounded amount (no cents) → invalid, no activation.
- 20 simultaneous pending payments → 20 distinct unique amounts + references.
- 5 simultaneous WhatsApp reminder claims → 1 link, 4 already-claimed.

## Deleting an example (CI stays green)

Booking: delete `services/examples/booking.ts`, the `examples.booking`
contract+router blocks, booking card in `src/routes/examples/+page.svelte`,
`booking` table in a new migration (never edit shipped migrations), and its
tests. Store: same with `services/examples/store.ts`, `examples.store`,
product/variant/cart/order tables. Manual payment, CRM, WhatsApp, money,
slots, public tenant are core — keep them; they are the lessons, not demos.

## Honest limits

- Booking capacity is 1 per slot in the example. For capacity N, claim
  numbered seats/slots with a unique constraint or a Durable Object —
  never count-then-insert.
- wa.me cannot send server-side; outbox `whatsapp.*` rows settle as
  `skipped` (link prepared for a human tap), never claimed delivered.
- Manual payment is semi-automated by design: human review is the point.
