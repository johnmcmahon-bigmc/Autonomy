# Outcome Agent node — code review

Review of the Outcome Agent DAG node: soundness, agentic pattern, config UI defects,
persistence, runtime behaviour, and what full XFlow step logging would require.

Reviewed on branch `claude/outcome-agent-review-tt7x0k`. 18 findings, 4 blocking.

---

## The three headline questions

### Is it really an agent?

**Structurally yes; functionally not yet.** `outcome-agent-runtime` runs a real
plan–act–observe loop: a model picks the next action from an allow-list, the result is
appended to an observation set, and the loop runs again until the model itself decides to
complete or escalate, or a budget stops it. Nobody scripts the order.

But the loop reasons about almost nothing. The observations handed back to the planner
contain only a capability id, an action id, and the literal string
`Observed <capability name>.` — never the retrieved data. It has exactly two working
adapters, both reading things already inside the Procedure. It is an agent architecture
with the data pipe disconnected.

Honest framing today: **a governed autonomous reader**. It decides its own path through
approved sources and decides when it is done. The defensibility of the "agent" label rests
on the control surface — per-capability authority, immutable contract versions,
server-side clamping, publish gated behind validation, an append-only action ledger, a
hard `maxWrites: 0` ceiling — rather than on the reasoning.

### Does it have access to data from earlier in the DAG?

**Designed for it; broken in practice.** The primary capability type is "read the
already-produced output of an ancestor node", and the executor does pass live upstream
outputs in. Two wiring faults break it (findings 2). On a first-pass run every ancestor
read throws *"No completed output is available"*. It only finds data on a resumed run,
after a pause flushed `outputs` to the execution row.

### Should every step be logged in XFlow the way Claude shows its work?

**Yes** — and it is mostly additive. `agent_events` is already append-only with visibility
tiers and an event version; `agent_actions` already carries rationale, authority,
observation and per-action `credits_used`/`cost_usd`. What is missing is content, not
plumbing: only three event types are emitted, the cost columns are never written,
`control_decisions`/`permission_decision` are never populated, and the UI polls at 5s
instead of subscribing. See "Instrumentation" below.

---

## Agentic pattern

A clamped ReAct loop with a deterministic understudy.

- Writes structurally impossible: `maxWrites` forced to 0 at compile, `write_count: 0`
  hard-coded in the runtime.
- Authority is per-capability and clamped server-side (`clamp()` restores scope, controls,
  boundaries and limits from a safe baseline whatever the model returns).
- Budget bounded twice: action count and wall clock.

Three things worth naming:

- **Not a tool-calling loop.** No function-calling API, no schema-validated arguments, no
  tool-result protocol — the model returns a JSON blob parsed from a text completion, and
  the capability's `inputSchema` is never enforced. Chosen arguments are then discarded by
  the adapter (finding 6), so the only real degree of freedom is *which* capability.
- **Deterministic understudy.** With no `LOVABLE_API_KEY`, `deterministicDecision` calls
  each capability once in registry order then completes. Good safety property, but such an
  environment silently runs a sequential reader that still records itself as an agent run.
- **No reflection, memory or sub-agents.** Observations are the only state, re-sent whole
  each turn; nothing persists across runs. Right scope for a governed read-only phase —
  worth stating so nobody expects Claude-like behaviour.

---

## Findings

| # | Severity | Issue |
|---|----------|-------|
| 1 | Critical | Planner never sees the data it retrieved |
| 2 | Critical | Upstream DAG outputs never reach the agent on a normal run |
| 3 | Critical | Every capability compiles to `prohibited` in a default workspace |
| 4 | Critical | Capability authority chosen in the UI is silently discarded on save |
| 5 | High | Unredacted personal data written to a workspace-readable audit table |
| 6 | High | Planner arguments ignored; the adapter always returns everything |
| 7 | High | Long runs severed by the platform, leaving runs stuck at `running` |
| 8 | High | The Human escalation switch is decoration |
| 9 | High | Decision-area authority has no runtime enforcement |
| 10 | High | Authority edits after compiling never reach the contract |
| 11 | Medium | "Run safety simulation" never runs the agent |
| 12 | Medium | `@`-mention tokens in the objective are never resolved |
| 13 | Medium | XFlow counters wrong or permanently zero |
| 14 | Medium | Every capability row reads "Capability invocation" |
| 15 | Medium | The modal can discard in-progress configuration |
| 16 | Medium | A blocked run is persisted to the DAG as completed |
| 17 | Low | Capability drift after publication fails the whole Procedure |
| 18 | Low | `procedureReleaseId` is passed the star id — verify |

### 1 — Planner never sees the data it retrieved (Critical)

Each capability result is stored on the action row in full, but the value pushed into the
observation set is summarised as `Observed <capability name>.`, and the prompt maps
observations down to `{capabilityId, summary, actionId}`. The model's entire evidence base
is a list of names it has already called.

- `supabase/functions/outcome-agent-runtime/index.ts:220` — summary construction
- `supabase/functions/outcome-agent-runtime/index.ts:121` — observations projected into the prompt

**Consequence:** the `complete` decision's `outcome` text is generated with no access to the
case data — an assertion about work the model cannot inspect. In a housing context that is
a fabricated finding presented as an evidenced outcome. Fix by passing a bounded, redacted
projection of the observation (record counts plus schema-selected fields, truncated) into
the prompt.

### 2 — Upstream DAG outputs never reach the agent on a normal run (Critical)

The executor passes live upstream results as `runtime_context.upstream`. The runtime
spreads `runtime_context` into its observation inputs, so the data lands under an
`upstream` key — but `runtimeOutput` only checks the top level and the namespaces
`datasource`, `think`, `asset`, `aggregator`, `systemUpdate`. The other source,
`star_executions.outputs`, is only written on pause, failure and completion, so it is
still `{}` mid-flight.

- `supabase/functions/star-executor/index.ts:1859` — `upstream: outputs`
- `supabase/functions/outcome-agent-runtime/index.ts:91` — namespace list without `upstream`
- `supabase/functions/outcome-agent-runtime/index.ts:185` — observation inputs assembled
- `supabase/functions/star-executor/index.ts:1890, 5825, 6110` — the only writes to `outputs`

**Consequence:** every ancestor read throws *"No completed output is available for
&lt;node&gt;"*, so on a fresh run all capability calls fail and the run escalates or ends
blocked. It appears to work only when resuming after an approval pause. Fix by reading
`upstream` in `runtimeOutput`, and ideally persisting `outputs` incrementally (which helps
every other node too).

### 3 — Every capability compiles to `prohibited` in a default workspace (Critical)

`capability_definitions.certification` defaults to `declared`. The compiler maps `declared`
straight to `prohibited`, and the runtime only accepts `read_ready`, `propose_ready` or
`autonomous_ready`. The UI's scoping treats a *declared read* capability as available — it
only raises an issue for declared non-read capabilities.

- `supabase/migrations/20260803120500_agent_capability_registry.sql:42` — default `declared`
- `supabase/functions/compile-agent-contract/index.ts:38` — `declared → prohibited`
- `supabase/functions/outcome-agent-runtime/index.ts:175` — certification gate
- `src/lib/agentic/capabilityScope.ts:75` — UI raises no issue for declared reads

**Consequence:** the modal says "N approved capabilities are available", the compiled
contract grants none, the node badge reads "0 available", and the run terminates on step 1
with *"No executable read capability is available."* Nothing explains why. Either surface
certification state in the capabilities step, or give ancestor-read capabilities an
automatic `read_ready` certification — they read data the Procedure already holds.

### 4 — Capability authority chosen in the UI is silently discarded (Critical)

The Capabilities step lets a designer set Inspect / Propose / Approval required /
Prohibited per capability, writing to `capabilitySummaries`. `persist()` rebuilds the
contract from `draftContract` and overrides only `label`, `objective`, `status` and
`limits.maxActions`. The chosen authority is never merged into `contract.capabilities`.

- `src/components/stars/canvas/OutcomeAgentNodeModal.tsx:459` — toggle writes to node data only
- `src/components/stars/canvas/OutcomeAgentNodeModal.tsx:253` — contract rebuilt without it

**Consequence:** the most consequential control in the configuration UI is inert — what
executes is whatever the compiler decided. With finding 3, there is no path through the UI
to grant a capability any authority at all. Fix this first: it is small and it makes the
screen honest.

### 5 — Unredacted personal data in a workspace-readable table (High)

`addAction` applies `redact()` to `proposed_arguments` only. The `observation` column
receives the raw adapter result, which is the *entire* output of the upstream node — no
schema projection, no field selection. `agent_actions` is readable by every workspace
member under RLS, and the capability's declared audit behaviour promises "a redacted
result summary".

- `supabase/functions/outcome-agent-runtime/index.ts:77, 219` — redaction applied to args, not observation
- `supabase/functions/outcome-agent-runtime/index.ts:99` — adapter returns the whole node output
- `supabase/migrations/20260803133000_agent_run_event_model.sql:106` — member-wide read policy
- `src/lib/agentic/nodeCapabilityDiscovery.ts:70` — the promise being broken

**Consequence:** resident data — including whatever the upstream MRI Housing node returned
— is durably stored in an audit table visible to the whole workspace, contradicting
documented behaviour. Project the observation through the capability's `outputSchema` and
run it through `redact()` before persisting; keep the full payload out of the ledger, or
behind `visibility: 'restricted'`.

### 6 — Planner arguments ignored (High)

`capabilityObservation(capability, args, …)` never reads `args`. Whatever the model asks
for, it receives the complete ancestor output; `inputSchema` is never validated or applied.

- `supabase/functions/outcome-agent-runtime/index.ts:99`

**Consequence:** arguments are recorded on the audit row as if they shaped the read, so the
trail overstates what happened.

### 7 — Long runs severed, leaving runs stuck at `running` (High)

`maxDurationSeconds` allows up to 1800 and defaults to 600. The executor awaits
`functions.invoke` with no timeout or abort, and the platform severs silent connections at
roughly two minutes — a hazard this codebase already documents and streams around for its
own model calls. The planner's calls are buffered, one per step, up to 25 steps.

- `supabase/functions/outcome-agent-runtime/index.ts:193` — duration ceiling
- `supabase/functions/star-executor/index.ts:564` — the ~2 minute sever, already known
- `supabase/functions/star-executor/index.ts:1837` — awaited invoke, no abort

**Consequence:** a run of more than a handful of steps fails the node while `agent_runs`
stays `running` with a null `completed_at`, so XFlow shows an agent that never finishes.
Cap the duration below the platform limit, or move the agent to a background invocation
the executor polls.

### 8–10 — Three controls that look enforced and are not (High)

**Human escalation (8)** exists only in node data and three pieces of modal copy. Never
compiled into the contract, never read by the runtime — which always escalates regardless.
Turning it off changes nothing.

**Decision-area authority (9)** travels as `policyControls` into `contract.controls`, is
snapshotted as `control_snapshot`, and is then never consulted by any gate. The only code
that touches controls hands them back to the agent as an observation. Setting *resident
communications: propose* has no runtime effect. `permission_decision` and
`control_decisions` are never written, so the timeline's "N policy control decisions
recorded" is always zero.

**Post-compile authority edits (10)** only reach the server through `compile()`; `persist()`
does not send `policyControls`. Changing a decision area then saving does nothing until you
recompile — and recompiling wipes capability summaries and invalidates the passing
simulation, which is not signposted in the wizard.

- `src/components/stars/canvas/OutcomeAgentNodeModal.tsx:537, 215, 253`
- `supabase/functions/outcome-agent-runtime/index.ts:200, 109`
- `supabase/functions/compile-agent-contract/index.ts:67`

**Consequence:** the Authority and Boundaries screens read as a policy engine and are a
record of intent. Defensible for a read-only phase, but the UI should say so — otherwise
the first write-capable release inherits controls nobody has exercised.

### 11 — "Run safety simulation" never runs the agent (Medium)

`simulate-outcome-agent` generates scenarios from the contract then evaluates them by
inspecting the contract JSON — does an escalation policy object exist, are capability
grants unique. The planner is never instantiated and no loop executes.

- `supabase/functions/simulate-outcome-agent/index.ts:12, 25`

**Consequence:** publication is gated on a contract lint a designer reasonably reads as "we
tested this agent". Rename it (Contract checks), or run it against the real runtime with
fixtures.

### 12 — `@`-mention tokens in the objective are never resolved (Medium)

The objective field offers an `@` picker inserting `{{nodeId.field}}` tokens, and the
sidebar encourages it. Nothing interpolates them — the runtime uses `contract.objective`
verbatim.

- `src/components/stars/canvas/connectorModalUtils.ts:85` — token format
- `supabase/functions/outcome-agent-runtime/index.ts:198` — objective used raw

**Consequence:** the planner is told to resolve the enquiry for `{{node-3.tenancy_ref}}`
literally. Interpolate against the execution context at run start, and record the resolved
objective on the run for audit.

### 13–14 — XFlow counters wrong or zero (Medium)

**Cost and credits (13)** are never written. The final run update sets status, completion,
action count, call count, write count and timestamp — not `credits_used` or `cost_usd` —
though every step makes a billable model call. The header always reads
*Credits 0 · Cost $0.0000*. `action_count` is `observations.length + 1`, which undercounts
failed calls (they never enter `observations`) and adds a phantom action when the loop
exits on a budget break with no terminal decision; it also disagrees with the row count the
timeline renders.

**Row labels (14)** read `action.observation?.summary`, but stored observations are shaped
`{source, nodeId, data}` — no `summary` key, so every capability row falls back to the
generic "Capability invocation".

- `supabase/functions/outcome-agent-runtime/index.ts:241`
- `src/components/stars/AgentXFlowTimeline.tsx:25, 59`

**Consequence:** exactly the numbers wanted in a running-total header are the untrustworthy
ones.

### 15–16 — Lost edits, and a blocked run recorded as completed (Medium)

**(15)** The rehydrate effect keys on the `node` object identity and unconditionally calls
`setDraft(node.data)` and `setStep('outcome')`. Any parent re-render producing a new node
object throws away in-progress configuration and jumps the wizard back to step 1. Key on
`node.id` and guard against clobbering a dirty draft.

**(16)** `maxActions` bounds the loop and `maxCapabilityCalls` is clamped to it, so a run
can exhaust its budget without a terminal decision. It finalises as `blocked` with *"No
terminal decision."* — and the executor persists the DAG node as `completed`, since only
`failed` throws. Downstream nodes proceed on an outcome never reached.

- `src/components/stars/canvas/OutcomeAgentNodeModal.tsx:87`
- `supabase/functions/outcome-agent-runtime/index.ts:208`
- `supabase/functions/star-executor/index.ts:1901`

### 17–18 — Drift handling, and a scope id to verify (Low)

**(17)** If a granted capability is later disabled, suspended or de-certified, the runtime
returns a hard 422 and the executor throws — the whole Procedure fails rather than the
agent escalating on a reduced capability set. For a published contract, degrade and
escalate, and record the drift as an event.
(`supabase/functions/outcome-agent-runtime/index.ts:178`)

**(18)** The canvas passes `procedureReleaseId={star.id}`. Capability scoping compares that
against `sourceReference.procedureReleaseId` and the scope template, and the value is
frozen into the contract's immutable scope. If releases carry their own identifiers,
`procedure_release` and `scope_template` provenance can never match and only canvas-node
capabilities will appear. Confirm against how release ids are minted.
(`src/components/stars/canvas/StarCanvasBuilder.tsx:1759`)

---

## How configuration is saved

Two stores, and the split is the strongest part of the design. The canvas node holds
presentational state plus a `contractId` pointer. The contract lives in `agent_contracts`
with immutable snapshots in `agent_contract_versions`; every save bumps `current_version`
and resets status to `draft`; publication is a separate Edge Function call that
re-validates server-side and stamps `published_version`. The runtime loads only
`status = 'published'`. The UI refuses to display a published state the server has not
confirmed, and re-reads the row on open so a passing simulation is never forgotten.

**Sound**

- Server-authoritative publish; the client cannot fabricate it.
- Immutable version snapshots with validation summaries attached.
- `agent_runs` unique on `(star_execution_id, parent_node_id)`, so the upsert is idempotent
  across resumes.
- Compile output clamped server-side — scope, controls, boundaries and `maxWrites: 0`
  restored from the safe baseline whatever the model returns.

**Weak**

- Node data mirrors contract state (`capabilitySummaries`, `contractStatus`) and can drift;
  the mirror is also where findings 4, 8 and 10 lose their data.
- Nothing reconciles a node whose contract was suspended or retired elsewhere.
- Cloning a node copies the `contractId`, so two nodes can point at one contract while
  `canvas_node_id` records only the first.
- The wizard's implicit ordering — compile, save, simulate, publish, and recompiling
  invalidates the rest — is never stated on screen.

---

## Instrumentation: making XFlow show the work

The sub-timeline already renders per-action rationale, authority, redacted inputs and a
terminal outcome, nested under the agent's node in the main XFlow. The node is marked
`running` before the agent is invoked, and action rows are inserted as the loop proceeds,
so steps do appear during the run — at five-second polling granularity. Four gaps separate
that from a Claude-style live trail:

1. **Emit an event per phase, not per outcome.** Only three event types are written:
   `agent.run.started`, `agent.capability.completed|failed`, and the terminal one. Add
   `agent.step.started`, `agent.planner.returned` (model, latency, tokens, decision type),
   `agent.observation.recorded` (source system, record count, bytes, fields disclosed),
   `agent.control.evaluated`, `agent.completion.evaluated`. `agent_events` is already
   append-only with `event_version` and visibility tiers — inserts, not migrations.
2. **Write the numbers you want to total.** `agent_actions.credits_used` and `cost_usd`
   exist and are never populated; so do `permission_decision` and `control_decisions`. Fill
   them per action and the header totals — capability calls, systems accessed (distinct
   provider), records read, credits, cost, elapsed — become a single aggregate.
3. **Push instead of poll.** Swap the 5s `refetchInterval` for a Supabase realtime
   subscription on `agent_actions` and `agent_events` filtered by run id; the member-read
   RLS policies already exist. That is what produces the live "Ran 24 commands, read 6
   files" feel.
4. **Summarise collapsed, detail expanded.** A one-line header — *"Read 4 sources across 2
   systems · 1 escalation · 38s"* — collapsed by default, expanding to the per-step trail
   with the rationale already stored on each action.

**Go further than Claude does.** A coding assistant's trail answers "what did it touch". A
governed public-service agent must answer "what was it allowed to do, and who decided" — so
put the authority applied, the control decisions evaluated, and the evidence ids alongside
each step. Those columns exist and are empty; filling them is what makes the trail
defensible to a regulator. Two cautions: bound event volume before logging per-token, and
fix finding 5 first — richer logging of an unredacted observation makes the
data-protection problem larger, not smaller.

---

## Recommended fix order

1. **Finding 4** — merge the designer's authority choices into the contract on save. Small,
   and it makes the config screen truthful.
2. **Findings 2 and 3** — read `upstream` in `runtimeOutput`, and resolve the certification
   mismatch so ancestor reads are grantable. The difference between an agent that runs and
   one that escalates on step 1.
3. **Findings 1 and 5** — one change, two wins: project observations through the
   capability's `outputSchema` and redact them, then feed that projection to the planner and
   store it on the action.
4. **Finding 7** — cap the duration under the platform limit before anyone runs a
   twelve-step agent in anger.
5. **Findings 8–11** — decide, per control, whether to enforce it or relabel it. Inert
   controls that look enforced are the failure mode that will hurt later.
6. **Instrumentation** — then build the live trail, on numbers that are finally correct.
