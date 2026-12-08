# GOV.UK Pay — Canvas Node Design (implemented — Phase 10)

Status: **implemented**. This started as a design-only document (Phase 9b);
Phase 10 built it as designed below — `paymentNode` on the canvas
(`src/components/stars/canvas/nodes/PaymentNode.tsx`), the create-payment
and webhook edge functions, and star-executor's async pause/resume handler.
The sections below describe the shipped design; nothing here is aspirational
anymore except the "open questions" in §5, which remain real follow-ups.

Reference: https://docs.payments.service.gov.uk/api_reference/

## 1. Where this fits

A governed procedure that needs to collect a payment (a housing repair
recharge, a planning application fee, a missed-bin-collection callout charge)
currently has no way to do it — `deliveryNode` sends messages, it doesn't
take money. This is a new outcome shape: **create a payment, hand the citizen
a link to pay it, and find out later (via webhook) whether they did.** That
two-phase, async-by-nature flow is architecturally closer to
`captureClarifyNode`/`conversationHandbackNode` (pause, wait for something
external, resume) than to `deliveryNode` (fire-and-forget).

## 2. GOV.UK Pay API summary

- **Base URL**: `https://publicapi.payments.service.gov.uk/v1` (production);
  sandbox/test accounts use a separate `*.pymnt.uk` or test base URL issued
  per-account — the real value should come from an env var, not be
  hardcoded, since it differs per GOV.UK Pay account.
- **Auth**: `Authorization: Bearer <api_key>` — a static per-service API key
  (no JWT signing, unlike GOV.UK Notify). Simple env var, same posture as
  `GOVUK_NOTIFY_API_KEY`.
- **Create a payment**: `POST /v1/payments`
  ```json
  {
    "amount": 14500,
    "reference": "case-88421-recharge",
    "description": "Repair recharge — 12 Rowan House",
    "return_url": "https://<this-app>/public-services/.../payment-complete?session=...",
    "email": "optional, for GOV.UK Pay's own receipt email",
    "metadata": { "conversation_session_id": "...", "star_execution_id": "..." }
  }
  ```
  - `amount` is in **pence**, not pounds — a common integration bug to guard
    against explicitly (validate/convert at the node config layer, not just
    trust whatever a canvas author typed).
  - `reference` is caller-supplied, should be unique per payment attempt (not
    reused across retries) — use `${star_execution_id}:${node_id}:${attempt}`
    matching this codebase's existing reference-construction convention
    (see `govuk-notify-send`'s `reference` field).
  - `return_url` is where GOV.UK Pay redirects the citizen's browser after
    they finish the hosted payment page — this only makes sense for a `web`
    channel session; SMS/phone channels have no browser to redirect, so a
    payment node only makes sense on the `web` conversation channel, or paired
    with a Notify SMS/email carrying the pay link (`_links.next_url.href`
    from the response) instead of a browser redirect.
  - Response includes `payment_id`, `state: {status, finished}`, and
    `_links.next_url.href` — the URL to send the citizen to (or put in an
    SMS/email) to actually pay.
- **Get payment status**: `GET /v1/payments/{payment_id}` — returns the same
  shape, `state.status` moves through `created` → `started` → `submitted` →
  `success` (or `failed`/`cancelled`/`error`, none of which are resumable).
- **Webhooks**: configured once per GOV.UK Pay account (via their admin
  dashboard, not per-request — same operational shape as GOV.UK Notify's
  delivery-receipt callbacks, and as this codebase's existing
  `twilio-status-callback`/`stripe-webhook`). Every payment state change
  fires a signed `POST` to a callback URL this app hosts. Signature: a
  `Pay-Signature` header, lower-case hex HMAC-SHA256 of the raw request
  body, keyed with a webhook-specific signing secret (separate from the API
  key) — verify by recomputing and comparing, same pattern
  `stripe-webhook`/`pipedrive-webhook` already use in this codebase for
  their own signature schemes.

## 3. Canvas node: `paymentNode` (as shipped)

A new node type, not an extension of `deliveryNode` or `systemUpdateNode` —
its runtime model (create → pause → resume on webhook) doesn't fit either of
those single-pass shapes, the same reasoning that put the seven
conversation-lane node types in `procedure-orchestrator` instead of
`star-executor` (see Recommendation 2 in the Autonomy backend build-out
plan). Component: `src/components/stars/canvas/nodes/PaymentNode.tsx`.

```
{
  "id": "pay",
  "type": "paymentNode",
  "data": {
    "label": "Take repair recharge payment",
    "amountPence": 14500,            // or a token, e.g. "{{think.recharge_amount}}"
    "description": "Repair recharge — {{trigger.address}}",
    "referencePrefix": "case",        // combined with execution/node id for uniqueness
    "notifyChannel": "sms" | "email", // which GOV.UK Notify channel carries the pay link
    "notifyTemplateId": "...",        // a real Notify template id — no template, no delivery
    "notifyRecipient": "{{trigger.citizen_identifier}}"  // optional override, this is the default
  }
}
```

**Scope decision**: only pay-link delivery via GOV.UK Notify was built, not
a live browser redirect (`return_url`/"web" mode from the original design).
star-executor has no connection to the citizen's browser at the point a
`paymentNode` runs — it's the operational lane, invoked after
procedure-orchestrator has already handed off — so there's nothing to
redirect. `return_url` is still set on the created payment (GOV.UK Pay
requires it) pointing at a generic `/public-services/payment-complete`
page, but the citizen actually reaches the payment by following the link
sent via Notify, not a live redirect. Wiring an in-conversation "pay now"
link (the "web" mode) is a frontend follow-up, not built here.

Edges: `allow` (payment succeeded) and `deny` (failed/cancelled/errored) —
same branch-gating contract `policyGateNode` established (`shouldSkipNode`
now also treats `paymentNode` as a branch source).

## 4. Backend (as shipped)

- **Table** `govuk_pay_payments` (mirrors `govuk_notify_notifications`):
  `id, star_execution_id, node_id, payment_id (GOV.UK Pay's), reference,
  amount_pence, status, resumed_at, error_message, created_at, updated_at`.
  Service-role only. `resumed_at` exists specifically to make the
  webhook-resume idempotent — GOV.UK Pay retries undelivered webhooks, and
  without a claim column two deliveries for the same terminal state would
  both try to resume the same execution.
- **Edge function** `govuk-pay-create-payment` — server-to-server from
  `star-executor`'s `paymentNode` handler, same posture as
  `govuk-notify-send`/`policy-evaluate`. Creates the payment, logs the row,
  returns `{payment_id, next_url, status}`.
- **Edge function** `govuk-pay-webhook` — public (`verify_jwt = false`,
  same posture as `stripe-webhook`/`twilio-webhook`), verifies
  `Pay-Signature`. Crucially, it does **not** trust the webhook body's own
  status field for the actual decision — it uses the body only to find
  *which* payment changed (`resource.payment_id`), then makes a fresh
  authenticated `GET /v1/payments/{id}` call to GOV.UK Pay for the
  authoritative current state before acting on it. Once that status is
  terminal (`success`/`failed`/`cancelled`/`error`) and not already
  resumed (the `resumed_at` claim), it calls `star-executor-resume` — the
  same generic resume endpoint the HeyGen async-render node already uses,
  not a payment-specific one — with `{execution_id, node_id, output:
  {branch: status === 'success' ? 'allow' : 'deny', payment_id,
  payment_status}}`.
- **`GOVUK_PAY_API_KEY`**, **`GOVUK_PAY_WEBHOOK_SECRET`** (separate secrets —
  the API key authenticates *this app to* GOV.UK Pay, the webhook secret
  authenticates *GOV.UK Pay to this app*; reusing one for the other
  silently breaks signature verification), and **`GOVUK_PAY_BASE_URL`**
  (defaults to the production API host; override for a sandbox/test
  account, per the open question below).

## 5. Open questions for whoever builds this

- Does the org's real GOV.UK Pay account use the production base URL or a
  test/sandbox one? Should probably be a configured value per organisation
  (a column, not a hardcoded constant) once real orgs with real GOV.UK Pay
  accounts exist, rather than assumed once and baked into the function.
- Refunds (`POST /v1/payments/{payment_id}/refunds`) and payment events
  history (`GET /v1/payments/{payment_id}/events`) are real, documented
  endpoints not covered above — deliberately out of scope for a first
  `paymentNode` cut, which only needs create + status + webhook to prove the
  full loop end to end, same "prove the wiring first" posture as every other
  connector phase in this build-out.

## 6. Icons

Both GOV.UK Notify and GOV.UK Pay now have real logo entries in
`src/lib/integrationIcons.ts` (Google's favicons proxy against
`notifications.service.gov.uk`/`payments.service.gov.uk`, the same fallback
convention this file already uses for every brand Simple Icons doesn't
carry — NEC Housing, MRI, Aareon, Civica, etc.), reachable from a canvas
node's `channel`/`source` value via `nodeSystemNames['govuk_notify'
\| 'govuk_pay']`, not just the title-case display name. Before this PR,
`nodeSystemNames` had no entry for either key, so `getNodeLogo('govuk_notify')`
— the exact call `DeliveryNode.tsx` makes — silently returned `null` and
every existing GOV.UK Notify delivery node rendered with no logo at all,
despite `nodeLibrary.ts`'s palette entries already referencing `iconKey:
'GOV.UK Notify'`. Both gaps are fixed now.
