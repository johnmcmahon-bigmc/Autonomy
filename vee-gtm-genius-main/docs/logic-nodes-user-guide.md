# Logic Nodes — User Guide

Logic nodes are the control-flow primitives of the Vee canvas. They never call
external services on their own; instead they shape **how** data flows between
data sources, AI think nodes, system updates, and delivery nodes.

This guide covers the seven logic nodes available today:

| Node          | Color    | Purpose                                                       |
| ------------- | -------- | ------------------------------------------------------------- |
| Gatekeeper    | Amber    | Human-in-the-loop autonomy control (auto / notify / approve)  |
| Aggregator    | Purple   | Merge multiple upstream branches into a single payload        |
| Conditions    | Amber    | Two-way `if / else` branching on a single boolean expression  |
| Router        | Emerald  | Multi-way branching on a labelled condition (route 0..N)      |
| Loop          | Teal     | Iterate over an array, running the body once per item         |
| Delay         | Slate    | Pause the flow for a fixed amount of time before continuing   |
| DataFormatter | Cyan     | Reshape / template upstream variables into a new payload      |

All seven nodes share the same glassmorphism styling on the canvas — there is
no functional difference between glass and the older "solid white" appearance,
but consistency makes it easier to spot logic vs. integration nodes at a glance.

---

## 1. Gatekeeper

**Purpose:** decide *who* approves the agent's output before it reaches a
delivery node.

### Settings
- **Autonomy level**
  - `Auto` — fully autonomous, no human review
  - `Notify` — runs autonomously and sends a courtesy ping
  - `Approve` — pauses the run until a human approves the result
- **Rejection feedback** — when enabled and the reviewer rejects, the rejection
  reason is fed back into the upstream Think node so the agent can re-attempt
  with the human's correction.

### Examples
- *"Draft a renewal email and pause for me to review before sending"* —
  Gatekeeper in `Approve` mode between Think and a Delivery node.
- *"Auto-publish the weekly report but ping me on Slack when it lands"* —
  Gatekeeper in `Notify` mode.

### Limitations
- Only one Gatekeeper per branch is meaningful — chaining two adds extra hops
  but no extra control.
- Approval requests are surfaced in the HITL queue; if a workspace has no
  approvers configured, runs in `Approve` mode will sit indefinitely.

---

## 2. Aggregator

**Purpose:** merge two or more upstream branches into a single normalized payload
so a downstream Think / Delivery node can reason over all of them at once.

### How it works
- Each row on the aggregator represents one upstream source.
- Edges into an aggregator must use a unique `targetHandle` (`target-0`,
  `target-1`, …) so React Flow renders them on distinct rows. Vee's AI flow
  generator now sets these automatically; if you wire edges by hand the canvas
  builder picks the next free row.
- The aggregator does **not** transform data — it just bundles the upstream
  payloads under named keys you control.

### Examples
- *"Combine deals from HubSpot, calls from Gong, and tickets from Zendesk
  before summarising the customer's health"* — three data sources fan into one
  aggregator, then a Think node downstream.
- *"Merge a Productboard feature export with a Jira backlog before drafting a
  changelog"* — two sources → aggregator → Think → Delivery.

### Limitations
- The aggregator is purely structural. If you need to filter or transform the
  merged payload, follow it with a DataFormatter or Think node.
- Maximum recommended fan-in is around 8–10 rows — beyond that the visual
  becomes hard to follow and downstream Think nodes start to struggle with
  prompt-token budgets.

---

## 3. Conditions

**Purpose:** two-way branch on a boolean expression (`if` / `else`).

### Settings
- **Condition** — a single expression that evaluates to true or false. You can
  reference any upstream variable using `{{variableName}}` syntax.
- **True / False outputs** — two source handles labelled `true` and `false`
  feed the appropriate downstream branches.

### Examples
- *"If the deal is over £50k, route to the executive Slack channel; otherwise
  use the standard channel"* — Conditions on `{{deal.amount}} > 50000`.
- *"If the support ticket is marked urgent, page on-call; otherwise log to
  Notion"* — Conditions on `{{ticket.priority}} == 'urgent'`.

### Limitations
- Only one expression per node — for multi-clause logic use a Router instead.
- Expressions are evaluated server-side; complex JavaScript-style logic is
  unsupported. Stick to comparisons, equality checks, and `&&` / `||`.

---

## 4. Router

**Purpose:** multi-way branch on a labelled condition. Use Router when you have
three or more downstream paths.

### Settings
- **Condition** — same expression syntax as Conditions, but it can return any
  value (string, number, boolean) which is then matched against route labels.
- **Routes** — an ordered list of labelled outputs. Route `0` is the default
  / "if" route; route `1` is "otherwise"; routes `2`+ are extra branches.

### Examples
- *"Route a renewal opportunity by region: EMEA → Slack #emea-renewals,
  AMER → #amer-renewals, APAC → #apac-renewals"* — three named routes on
  `{{deal.region}}`.
- *"Send onboarding emails based on plan tier (Free / Pro / Enterprise)"* —
  three routes on `{{customer.plan}}`.

### Limitations
- Routes are matched in order — the first match wins, the rest are skipped.
- Maximum 5 routes per node visually (extra ones still work, but the labels
  start to overlap on the canvas).

---

## 5. Loop

**Purpose:** iterate over an array, running the body once per item.

### Settings
- **Iterate over** — the upstream variable to loop over, e.g. `{{deals}}`.
- **Item label** — the name to bind each item to inside the loop body, e.g.
  `deal`. Downstream nodes can then reference `{{deal.amount}}`,
  `{{deal.owner}}`, etc.
- **Max iterations** — safety cap to prevent runaway loops (default 100).

### Output handles
- **`body`** — runs once per item; everything connected here executes inside
  the loop.
- **`done`** — runs once after the loop finishes; use this for "after all
  items processed" delivery.

### Examples
- *"For each at-risk deal, draft a personalised save-the-deal email and queue
  it in HubSpot"* — Loop over `{{atRiskDeals}}`, body wires into Think →
  System Update.
- *"For each new GitHub issue tagged `bug`, create a Linear ticket and ping
  the assignee"* — Loop over `{{issues}}`, body wires into System Update →
  Delivery.

### Limitations
- Loops execute serially, not in parallel — long arrays will multiply the
  total run time. Keep `Max iterations` reasonable.
- The body branch is independent of the `done` branch; if you need a single
  delivery summarising all iterations, fan back into an Aggregator after
  `done`.
- Nested loops work but the prompt-token budget compounds quickly — prefer a
  flat loop over a pre-filtered array when possible.

---

## 6. Delay

**Purpose:** pause the flow for a fixed amount of time before continuing.

### Settings
- **Delay (minutes)** — how long to wait. Values >= 60 are displayed in hours
  for readability.

### Examples
- *"Wait 24 hours after the welcome email, then send a follow-up if the user
  hasn't logged in"* — Delay 1440m between two Delivery branches.
- *"Throttle outbound calls so we never queue more than one per minute"* —
  Delay 1m inside a Loop body.

### Limitations
- Delay is wall-clock based, not business-hours aware — to respect office
  hours combine with a Conditions node that checks `{{trigger.timestamp}}`.
- Long delays (>24h) are persisted to the database and resumed by the
  scheduler; very short delays (<10s) are not recommended because Edge
  Function cold starts can dominate the wait.

---

## 7. DataFormatter

**Purpose:** reshape / template upstream variables into a new payload that
downstream nodes can consume more easily.

### Settings
- **Template** — a JSON or text template using `{{variable}}` placeholders.
  The result becomes the node's output payload.

### Examples
- *"Flatten a nested HubSpot deal into the exact JSON shape my Slack template
  expects"* — DataFormatter with a JSON template referencing
  `{{deal.properties.dealname}}`, `{{deal.properties.amount}}`, etc.
- *"Build a markdown bullet list from an array of items before passing it to
  a Notion delivery node"* — DataFormatter with a templated string.

### Limitations
- DataFormatter is **not** a code node — there is no scripting, no loops, no
  conditionals inside the template. For anything more sophisticated use a
  Think node with a deterministic prompt.
- The output is a single value; if you need multiple outputs, use multiple
  DataFormatter nodes in parallel.

---

## General tips

- **Logic nodes never call external services.** They only manipulate the flow
  graph and the variables travelling through it. If a logic node appears to
  "do something" externally it's because the *next* node in the chain is
  making the call.
- **Connect handles deliberately.** When wiring into an Aggregator, each
  source must use a distinct `targetHandle` row — connecting two sources to
  the same row visually collapses the inputs and breaks the merge.
- **Variables propagate downstream.** Anything an upstream node produces is
  available to every downstream logic / Think node via `{{variableName}}`
  syntax — you don't need to re-declare them in each node.
- **When in doubt, prefer fewer nodes.** A single Conditions node is easier to
  reason about than three nested Routers. Logic nodes are cheap, but each one
  adds visual clutter and a place for the AI to misroute data.

---

## Related docs

- `docs/twilio-integration-guide.md` — example of wiring a Twilio webhook
  trigger through logic nodes.
- `src/components/stars/canvas/nodes/` — source code for each node renderer
  if you want to dig into the implementation.
