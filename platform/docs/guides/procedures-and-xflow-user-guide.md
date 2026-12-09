# Procedures and XFlow — a user guide

**Version:** 1.0
**Date:** 10 August 2026
**Audience:** service designers, delivery consultants, product managers, solution architects
**Companion to:** `docs/architecture/made-tech-autonomy-architecture-and-product-handoff-v1.2.md`

This guide explains how to build, run and monitor a Procedure — the executable unit of work in Autonomy. It walks the whole surface: how a Procedure starts, every node type you can place on the canvas, how each one is configured, how nodes pass data to each other, and how to read what happened in XFlow.

The appendices are worked examples. If you learn better from a finished thing, start at Appendix A.

## Capability labels

Where implementation maturity matters, this guide is explicit. Do not repeat a claim in a customer setting without checking the label.

| Label | Meaning |
|---|---|
| **Live** | Executes real work against a real system or runtime today. |
| **Live with setup** | The runtime exists; credentials, templates, mappings or customer profile validation are required first. |
| **Trace marker** | Appears on the canvas and in XFlow, but the real work happens elsewhere (usually the conversation runtime). Completes immediately. |
| **Stub** | Recorded but not yet functional. Completes with a flag saying so, deliberately, so it does not block the rest of a governed run. |

---

# Part 1 — What a Procedure is

## 1.1 Where it sits

```text
Organisation
└── Service Area          e.g. Housing
    └── Service           e.g. Complaints handling
        └── Procedure     e.g. Investigate a Stage 1 complaint
            └── Canvas    the executable graph
```

A **Service** is what the organisation commissions and governs. A **Procedure** is one independently versioned, independently executable flow inside it. A Service may have one Procedure or a dozen.

The **Canvas** is the Procedure. It is not a diagram of the Procedure — it is the authoritative definition that executes. If it is not on the canvas, it does not happen.

## 1.2 The execution model

A Procedure is a **directed acyclic graph**, not a list of steps.

- Nodes connected by edges. An edge means *"this must finish before that starts"*.
- Nodes with no unmet dependencies run **in parallel**. Three data sources hanging off a trigger all fetch at once.
- A node's output is retained for the whole run, addressable by every downstream node.
- Some nodes **pause** the run durably — human approval, payment, delay, agent awaiting approval. The run resumes later, in the same execution, with all prior state intact.
- Every node execution is persisted as it happens. XFlow is not a log written at the end; it is the run's state.

Practical consequence: to make two things happen in order, connect them. To make them happen at the same time, don't. Designers who come from flowchart tools tend to over-serialise — a chain of five data reads takes five times as long as five parallel ones.

## 1.3 What "completed" means

A completed Procedure execution is not necessarily a completed public-service obligation. A repair raised is not a repair done. Where the obligation outlives the run, use a **Case** (see the System Update node, Autonomy Cases channel) and let the case hold the deadline, the tasks and the evidence.

---

# Part 2 — How a Procedure starts

Five ways, and they are not interchangeable.

## 2.1 Manually

Run it from the canvas or the Service workspace. Used for testing, for genuinely occasional work, and for analyses somebody asks for on demand.

## 2.2 On a schedule — **Live**

A **Trigger** node with `triggerType: schedule` and a five-field cron expression. `star-scheduler` runs every minute, finds definitions whose next run has elapsed, fires the executor, then advances the next run time.

Cron supports wildcards, steps, ranges and lists: `0 6 * * *` (06:00 daily), `*/15 * * * *` (every fifteen minutes), `0 7 * * 1-5` (07:00 weekdays), `0 2 1 * *` (02:00 on the 1st).

This is the trigger that makes **headless Procedures** possible — flows with no front end at all, where nobody submits anything and the work simply arrives done. Most of the highest-value automation in this platform is scheduled, not conversational.

## 2.3 By an external event or webhook — **Live**

A **Trigger** node with `triggerType: event` (a named source) or `webhook` (catch an arbitrary payload). The inbound payload is spread into the trigger's output and aliased as `trigger`, so `{{trigger.reference}}` works immediately downstream.

## 2.4 From a Service or conversation — **Live**

A resident or staff conversation resolves what the person needs, gathers the minimum sufficient information, and invokes the Procedure. The captured fields arrive as the trigger payload. On the canvas this appears as a **Conversation Trigger** node, with a **Procedure Invocation** trace marker showing where the runtime decided it knew enough to commit.

The conversation is not the Procedure. It decides *whether and when* to start one.

## 2.5 As a capability of another Procedure — **Bounded**

A published Procedure can be exposed as a capability that another Procedure — or an Outcome Agent — invokes. Guarded by exact release version, certification, maximum nesting depth, cycle prevention and idempotent child execution. Disabled by default.

## 2.6 Resumed

Not a start, but worth naming. A run paused at a Gatekeeper, a payment, a delay or an agent approval resumes into the *same* execution when the event arrives. Nothing is re-run; nothing is lost.

---

# Part 3 — Passing data between nodes

This is the part people get wrong, so it comes before the node reference.

## 3.1 The token syntax

Anywhere a node accepts text — a prompt, a message body, a query filter, an objective — you can interpolate upstream data:

```text
{{nodeId}}                     the whole output of that node
{{nodeId.field}}               one field
{{nodeId.data.records}}        a nested path, dot-separated
```

Node IDs are ugly (`datasource-1786036521521`). You are not expected to type them. Every configuration modal has an **Available data** sidebar listing upstream nodes and their fields; click one, or type `@` in the field, and the correct token is inserted at the caret.

## 3.2 The namespaces

As well as the raw node ID, the executor exposes convenience namespaces:

| Token | What it reaches |
|---|---|
| `{{trigger.field}}` | The trigger payload — inbound webhook, conversation captured fields, event body |
| `{{datasource.<nodeId>.field}}` | A Data Source node's result |
| `{{think.<nodeId>}}` | A Think node's output text |
| `{{aggregator.<nodeId>}}` | An Aggregator's combined content |
| `{{systemUpdate.<nodeId>}}` | A System Update's result, including `caseId` and `reference` |
| `{{asset.<nodeId>}}` | A generated asset's URL |
| `{{report.<nodeId>}}` | A Reporter node's output |
| `{{agent.<nodeId>}}` | An Outcome Agent's result and its deliverables |
| `{{aggregated_context}}` | Everything accumulated so far, for prompts that want the lot |

## 3.3 Unresolved tokens fail loudly — and that is a feature

If a token cannot be resolved, most nodes leave it as literal text; **delivery nodes throw**. A message containing `{{agent-1.stage_1_response.body}}` that resolved to nothing will not be sent — the node fails with the unresolved token named.

This is deliberate and it is your main safety net. If an Outcome Agent escalated instead of drafting, the downstream email cannot go out half-formed. Do not "fix" such a failure by removing the token; fix why the upstream produced nothing.

## 3.4 Two rules of thumb

1. **Reference the narrowest thing you need.** `{{datasource-1.data.tenancy.reference}}` beats dropping an entire record set into a prompt. Cheaper, faster, and far less likely to confuse a model.
2. **Prefer structure over prose between machines.** If a Think node's output feeds a Condition, ask it for a single value, not a paragraph you then have to parse.

---

# Part 4 — The node reference

Twenty-seven node types, grouped by what they are for. For each: what it does, how you configure it, what it outputs, and what to watch for.

## 4.1 Starting nodes

### Trigger — **Live**

Starts the Procedure. One per Procedure, at the top.

**Configure:** the trigger type (schedule, event, webhook), and for a schedule, the cron expression. Event triggers name their source.

**Outputs:** the inbound payload, spread flat, plus aliased as `trigger`.

**Watch for:** a schedule with no upstream data of its own — a scheduled Procedure must fetch its own context in the nodes that follow, because nobody handed it any.

### Conversation Trigger — **Live**

Marks a Procedure invoked from a resident or staff conversation. The conversation's captured fields arrive as the trigger payload.

**Configure:** the entry contract — what the conversation must have established before it may invoke this Procedure.

### Service Submission — **Live**

The resident-facing submission entry point for a Service: a structured submission (form-like, but compiled from the Service's information plan) that opens the Procedure.

**Outputs:** the submitted fields, including uploaded evidence references.

### Procedure Invocation — **Trace marker**

Shows where the conversation runtime decided it knew enough to commit to this Procedure. If the executor is running this canvas, that decision already happened. It exists so the trace reads honestly rather than skipping a step.

## 4.2 Reading data

### Data Source — **Live per connector**

Retrieves records from a system of record. The workhorse of almost every Procedure.

**Configure:** pick the system, then describe what you need. For MRI Housing, you write it in ordinary language — *"all open repairs for this property from the last 12 months, including appointments and notes"* — and Autonomy compiles an inspectable logical query: primary object, canonical filters, relative dates, selected outputs, ordering, limit. You can preview it read-only against sample values before saving. Natural language is interpreted **at design time**; the saved query is not reinterpreted on every run.

Inputs are mapped from upstream: the property reference comes from `{{trigger.uprn}}` or a prior node, not from a hardcoded value.

**Outputs:** `{ status, source, data, records, output_fields, request }`. The payload is usually under `data`.

**Connector truth:** MRI Housing repairs reads are **Live with setup**. HubSpot, Linear and Productboard are **Live**. Several public-sector connectors (NEC Housing, Civica, Idox, Capita) are **fixture-backed** — they prove the wiring end to end and are marked as fixtures in the output, but they are not yet real adapters. Dynamics 365 exists as a canvas entry with **no read branch yet**. Check before you demo.

### Intelligence — **Live**

External or web-scale enrichment rather than a system of record. Use it for context that is genuinely outside the organisation.

## 4.3 Reasoning

### Think — **Live**

One model task with a governed prompt. The most-used node after Data Source.

**Configure:** the instruction, written as **segments** — a mix of typed text and inserted data tokens, so the prompt is inspectable rather than an opaque string. Then the provider and model, creativity (temperature), and the output format you want back.

**Outputs:** the generated content, addressable as `{{think.<nodeId>}}`.

**Watch for:** a Think node is *one inference*. It does not loop, it does not choose tools, it does not adapt. If your instruction says "keep looking until you find…", you want an Outcome Agent. If it says "classify this into one of five categories", Think is exactly right — and cheaper.

### Outcome Agent — **Live**

A bounded agent that pursues one outcome, choosing its own path. Covered fully in the architecture handoff §13–14; here is what you configure.

**Configure, in seven steps:**

1. **Outcome** — what it should achieve, in prose. Upstream tokens are resolved at run start.
2. **Available data** — which earlier steps it may read. Data sources and policy gates upstream are available by default; anything else (a Think classification, a created case, a submission) you switch on deliberately. Approving a step registers and certifies a scoped read capability.
3. **Authority** — per-capability (inspect / propose / approval required / prohibited), plus the governed decision areas: upstream context, external writes, resident communications, case closure, compensation.
4. **Deliverables** — the artefacts it must hand back. Each has a key, a label, a description, a format (timeline / determination / written response / structured data), whether it is required, and whether it is resident-facing.
5. **Boundaries** — human escalation on or off, and the maximum action budget.
6. **Completion** — the compiled criteria, including evidence-gating on required deliverables.
7. **Review** — save and validate, run contract checks, publish.

**Outputs:** `{ status, outcome, deliverables, actions_taken, records_read, systems_accessed, evidence_action_ids, … }` plus each deliverable flattened, so `{{agent-1.stage_1_response.body}}` works directly.

**Watch for three things.** The agent writes to nothing — it recommends and drafts; a person or a deterministic node acts. A resident-facing deliverable under *approval required* will **suspend the whole Procedure** until someone approves, which is usually what you want but will surprise you the first time. And a required deliverable whose decision area is *prohibited* means the run can only escalate — the modal warns you about that combination at design time.

## 4.4 Governance

### Gatekeeper — **Live**

Human approval. The most important node in the platform.

**Configure:** the autonomy level — `auto` (no pause; continue), `review` or `approve` (pause) — plus the review criteria the reviewer sees, and who reviews.

**Behaviour:** on `review`/`approve` the run pauses durably as awaiting approval. A reviewer approves or rejects. Approval does not itself perform the action; it authorises the run to continue and a one-use token resumes it.

**Watch for:** `auto` is a legitimate setting and a dangerous one. It means the gate is documented but not enforced. Use it to stage a rollout — ship with `approve`, earn `auto` — not to make a demo flow faster.

### Policy Gate — **Live**

Evaluates the Service's published decision model against the facts gathered so far, by calling the policy evaluator.

**Configure:** which policy pack / decision model to evaluate.

**Outputs:** the decision, the controls evaluated and the citations behind them.

**Watch for:** the policy gate evaluates *published* policy. Re-indexing a source changes nothing at run time until the decision model is recompiled, reviewed and released. That is the point.

## 4.5 Logic and flow control

### Conditions / Router — **Live**

Branching. Conditions evaluates a rule and routes; Router fans to a named path.

**Configure:** either deterministic rules over upstream values, or **agentic mode** — a prompt (again as inspectable segments) that decides the branch, with a context snapshot of the run supplied to the model.

**Watch for:** prefer deterministic rules for anything consequential. An agentic branch is convenient for messy natural-language routing and inappropriate for "is this over the statutory threshold".

### Loop — **Live**

Iterates over an array from an upstream node.

**Configure:** the maximum iterations (capped at 100, default 25) and the error tolerance — `skip` a failing item or stop the loop.

**Outputs:** `{ totalItems, iterations: [{ index, item, outputs, failed }] }`.

**Watch for:** the cap is real. A loop over 4,000 properties will process the first 25. For genuine bulk work, iterate over a *prioritised, filtered* collection — which is usually better service design anyway.

### Delay — **Live**

Waits. Configure the delay in minutes.

**Watch for:** a delay is not a statutory clock. Clocks belong on a Case, where they survive, escalate and can be evidenced. Use Delay for pacing, not obligations.

### Aggregator — **Live**

Combines several upstream outputs into one context payload, so a downstream prompt or report has a single coherent input.

### Data Formatter — **Live**

Reshapes data between nodes. Modes include extracting specific fields from records (pick the fields you want and drop the rest) and formatting a message.

**Watch for:** the cheapest way to make a Think node reliable is to feed it three fields instead of forty. Reach for the formatter before you reach for a bigger model.

## 4.6 Acting

### System Update — **Live per channel**

Writes to a system of record. The one that changes the world, so it is the one to configure carefully.

**Configure:** the channel and the logical action (create / update), the primary object, the field mappings from upstream data, and whether to run as a **dry run**.

**Channels of note:** **Autonomy Cases** is first-party and the strongest proven write — typed case creation with published case-type version, schema and required-field validation, allowed values, dry run, idempotency and provenance, returning the case ID and reference. MRI Housing supports `create_job` and `add_note`. Several public-sector channels are fixture-backed.

**Outputs:** `{ status, channel, action, case, case_id, reference, caseType }` for cases; channel-specific shapes elsewhere.

**Watch for:** dry run first, always. And check the idempotency story before putting a write behind a retry.

### Delivery — **Live with setup**

Sends something to somebody. Email, SMS, letter, Teams, Slack, content library.

**Configure:** the channel, the destinations, the template (GOV.UK Notify needs an approved template ID per channel), the recipient — usually resolved from upstream — and the message, again as segments with tokens.

**Watch for:** this is the node that throws on unresolved tokens, and thank goodness. Also: for a resident-facing artefact from an Outcome Agent, template the **prose field** (`{{agent-1.stage_1_response.body}}`), not the artefact object, or you will email raw structured content complete with the agent's own caveats. The variable picker offers the right field first.

### Payment — **Live with setup**

Takes a payment via GOV.UK Pay, Adelante, Civica Pay or Pay360. Genuinely asynchronous: the run pauses and resumes on the provider callback.

**Configure:** provider, amount mode (fixed or resolved from upstream), description, and the notification channel and template for the payment request.

### Asset — **Live**

Generates a document, image or other artefact and returns its URL.

### Reporter — **Live**

Produces a formatted report from upstream data. Prefers a single upstream with `records`/`data`/`content`; otherwise bundles all upstreams keyed by node.

**Configure:** the format override, or leave it on `auto` to let the node sniff what the downstream consumer needs.

**Watch for:** Reporter is the natural terminal node of a headless analytical Procedure — pair it with Delivery to land the output in an inbox or channel.

### Routine — **Live**

A saved reusable sub-sequence, for steps you repeat across Procedures.

## 4.7 Conversation family

These nodes describe how a live conversation behaves. The real-time work happens in the conversation runtime; on the canvas they document and, where noted, execute.

| Node | Status | Purpose |
|---|---|---|
| Intent Router | Trace marker | Where the runtime resolved which Service or Procedure the person needs |
| Capture / Clarify | Trace marker | Where it gathered or confirmed the minimum sufficient information |
| Conversation Response | Live | What is said back to the person |
| Conversation Handback | **Stub** | Asking the resident for more (photos, confirmation) mid-run. Recorded, not yet sent |
| Conversation Escalation | **Stub** | Transferring a live case to a human or queue. Recorded, not yet sent |

Be straight about the two stubs. They complete with a flag saying the citizen round-trip is not yet wired into the operational lane — deliberately, so a governed run is not blocked by a gap. Do not design a customer's critical path through them yet.

## 4.8 End — **Live**

Marks a terminal state explicitly. Optional but good practice on multi-branch Procedures: it makes "which way did this run finish" answerable at a glance in XFlow.

---

# Part 5 — Monitoring with XFlow

## 5.1 What XFlow is

The execution evidence surface. Every node execution, as it happens, with input, output, route, status, retries, errors, cost, duration and external references. It is not a report generated afterwards; it is the run.

## 5.2 Reading a run

Nodes appear in execution order with a status: pending, running, completed, cached, awaiting async, failed, skipped. Each expands to show what went in and what came out. A skipped branch shows *why* it was skipped. A failure shows the error, not a generic red cross.

## 5.3 The Outcome Agent sub-timeline

An Outcome Agent node expands into its own live trail, because "the agent ran" is not enough to trust it.

**A running-total header:** actions, sources read, records disclosed, systems accessed, artefacts drafted, writes (zero, in this phase), elapsed time — with model calls, tokens, credits and cost beneath. These move while the run is in flight.

**Per action:** a written summary of what happened, the rationale the agent recorded, the authority it acted under, the permission decision, every policy control evaluated, the arguments it asked for, and observation metrics (records, fields disclosed, whether the view was truncated). Denials stay on the trail with their reason — the fact that the agent asked and was refused is part of the record.

**Per run:** the resolved objective (what it was *actually* asked, after token interpolation), contract version, capability drift warnings, slice boundaries on long runs, rendered previews of each drafted artefact, and the terminal outcome — completed, escalated, blocked or awaiting approval.

XFlow deliberately does not expose model chain-of-thought. It exposes what the agent was permitted to do, what it read, what it decided and who approved — which is what makes the trail defensible rather than merely interesting.

## 5.4 Operating

Live views cover active runs, waits, failures, pending approvals, connector latency, cost and kill-switch state. A paused run can be resumed or restarted. A workspace, an Agent Contract or a single capability version can be suspended with a recorded reason. Evidence export produces a hashed, reproducible snapshot — run, contract, actions, redacted inputs, events, rationale, approvals and external executions.

---

# Part 6 — Choosing the right node

The most common design error is reaching for intelligence where determinism belongs. Work down this list and stop at the first one that fits.

```text
One deterministic read?                          → Data Source
A known, consequential sequence?                 → Procedure with deterministic nodes
One classification or piece of drafting?          → Think
Objective clear, but the route depends on
  what you find, over several steps?             → Outcome Agent
Judgement that cannot be delegated?              → Gatekeeper (or a human task on a Case)
```

Do not use an Outcome Agent to avoid designing a process you already understand. Its value is adaptivity under governance, and adaptivity you don't need is just cost, latency and audit surface.

---

# Appendix A — Housing complaint investigation

The reference Procedure. It turns Stage 1 complaint handling from eight hours of assembly plus a judgement into a judgement.

## A.1 The canvas

```text
[Service Submission]  Resident submits a complaint
        ↓
[System Update]       Create Autonomy case  (channel: autonomy_cases, CreateCase)
        ↓
[Think]               Classify: category, severity, service area
        ↓
[Data Source]         MRI Housing — tenancy, repairs, appointments, notes, contact history
        ↓
[Outcome Agent]       Investigate and prepare the Stage 1 response
        ↓
[Gatekeeper]          Case worker reviews the package
        ↓
[Delivery]            GOV.UK Notify — email the approved response
        ↓
[System Update]       Record the outcome and close the Stage 1 clock on the case
        ↓
[End]
```

## A.2 Node by node

**Service Submission.** Compiled from the Service's information plan: what happened, when, what the resident wants, evidence upload. Outputs the fields plus attachment references.

**System Update — create the case.** Channel `autonomy_cases`, action `CreateCase`, typed against the published complaint case-type version. Field mappings pull from the submission. Returns `case_id` and `reference` — the reference the resident will quote and the response will cite. Do this early: everything downstream hangs off a real case, and the obligation outlives the run.

**Think — classify.** Instruction segments: *"Classify this complaint. Return category, severity and responsible service area."* with `{{submission-1.complaint_text}}` inserted. Low creativity, structured output. Cheap, fast, deterministic enough to route on.

**Data Source — MRI Housing.** Design-time natural language: *"all repairs for this property in the last 24 months including appointments and notes, plus tenancy and contact history"*. Property reference mapped from the submission or the case. Compiled to an inspectable query, previewed before saving.

**Outcome Agent — investigate.**

- *Outcome:* "Build a timeline of events from the complaint and the tenancy, repairs and contact history retrieved earlier. Decide whether the complaint should be upheld, and draft a Stage 1 response for a case worker to review." Tokens resolved at run start, so the trail shows what it was actually asked.
- *Available data:* the submission, the case, the classification, the MRI read — each switched on deliberately and certified.
- *Authority:* inspect on all four reads. External writes prohibited. Case closure prohibited. Resident communications set to *propose* (draft, never send) or *approval required* (draft, and suspend the Procedure).
- *Deliverables:* `timeline` (dated events, cited sources, stated gaps), `determination` (upheld / partially upheld / not upheld / cannot determine, with reasoning, policy basis and remaining uncertainty), `stage_1_response` (markdown, resident-facing).
- *Boundaries:* human escalation on; twelve actions.

It reads what it needs in the order it chooses, narrowing each read to relevant fields. It cannot complete until all three artefacts exist. If the evidence is contradictory or missing, it escalates and says what is missing rather than inventing a finding.

**Gatekeeper.** Autonomy level `approve`. The reviewer sees the whole package — timeline, finding, draft — with the criteria to check. If the agent's resident-communications authority was *approval required*, the run has already suspended by this point and the approval is a real recorded one.

**Delivery.** GOV.UK Notify email. Body templates `{{agent-1.stage_1_response.body}}` — the prose field. Recipient resolved from the tenancy. If the agent escalated instead of drafting, this token does not resolve and the node fails loudly. Nothing unapproved or half-formed reaches the resident.

**System Update — record the outcome.** Writes the determination, the response and the evidence references back to the case, and closes the Stage 1 clock.

## A.3 Why this makes autonomous complaint handling real

Four things, and they are all about trust rather than intelligence.

**The chronology is the work.** Most of a Stage 1 investigation is assembling what happened across systems that don't talk. That assembly is mechanical, and it is what the agent does — with every claim cited to the action that produced it.

**The finding is a recommendation, structurally.** The determination is stored as a *proposal*. Nothing in the Procedure can close the case on the agent's word; closure is a write, and the agent's write ceiling is zero.

**Nothing reaches the resident unapproved.** Two independent guards: the approval suspension, and the delivery node's unresolved-token failure. Belt and braces, on purpose.

**The audit trail is the by-product, not a project.** Every source read, field disclosed, control evaluated and approval given is on the trail as it happened. When the Ombudsman asks how this decision was reached, the answer already exists.

---

# Appendix B — Next-generation resident experience

One conversation that ends in completed work. The Procedures behind it are ordinary; the trick is that the conversation decides *which* one to invoke and does not start until it knows enough.

```text
[Conversation Trigger]      resident: "I need help with my rent, a repair, and my council tax"
        ↓
[Intent Router]             three intents identified
        ↓
[Capture / Clarify]         minimum sufficient information for each
        ↓
[Procedure Invocation]      ── fan out ──
        ├── Report a repair          → case, MRI job, appointment offer, confirmation
        ├── Arrange a rent payment   → balance read, Payment node, receipt
        └── Council tax enquiry      → answer from policy, or case for the team
        ↓
[Conversation Response]     "Here's what I've sorted for you today" + references
```

Design notes: each lane is a separate Procedure, separately versioned and releasable, so a repairs change cannot break council tax. Authentication steps up per lane — reporting a repair may need only property context; seeing a rent balance needs identity, housing relationship *and* rent-account binding. And the resident is asked nothing that a system already knows.

---

# Appendix C — Statutory returns and back-office assembly (headless)

No front end. Nobody submits anything.

```text
[Trigger: schedule]     0 6 1 * *   monthly, 06:00 on the 1st
        ↓
[Data Source] × N       each system the return draws on, in parallel
        ↓
[Data Formatter]        reshape to the return's declared field structure
        ↓
[Aggregator]            one coherent payload
        ↓
[Outcome Agent]         "Assemble this return against its published format.
                         Flag every field you cannot evidence, and why."
        ↓
[Conditions]            exceptions found?
        ├── yes → [Gatekeeper] exception queue for the responsible officer
        └── no  → continue
        ↓
[Reporter]              the submission-ready return + an evidence pack
        ↓
[Delivery]              to the accountable owner
```

The agent earns its place here because *finding the gaps* is the adaptive part — a fixed branch tree cannot anticipate which of two hundred fields will be unevidenced this month. What it must not do is fill a gap it cannot evidence; the deliverable declaration says so explicitly, and the finding lists what is missing.

Same shape, different content: Ombudsman and disrepair evidence packs, TSM and complaints analysis, executive briefings assembled from any system.

---

# Appendix D — Proactive void management (headless)

Voids are where resident need, operational hand-offs and the P&L meet, and the value calculation is one most landlords already know.

```text
[Trigger: schedule]     0 5 * * *   daily
        ↓
[Data Source]           tenancies with an end date in the next 60 days
        ↓
[Loop]                  per tenancy (prioritised, capped)
        ├── [Data Source]      property, archetype, compliance certificates, open repairs
        ├── [Outcome Agent]    "Predict the works, surveys and compliance checks this void
        │                       will need. Identify the critical path and its risks."
        │                       deliverables: works_forecast, critical_path, risk_register
        └── [System Update]    pre-open a void case with the forecast attached  (dry run first)
        ↓
[Aggregator]            portfolio view
        ↓
[Reporter]              prioritised void pipeline, ordered by rent-loss exposure
        ↓
[Delivery]              voids manager + asset lead
```

The point is the calendar. Traditional void management starts when the keys come back; this starts when the notice lands, which is where the void days actually get saved. Note the loop cap — iterate over a prioritised, filtered set, not the whole portfolio.

---

# Appendix E — Contractor and asset performance analysis (headless)

The analysis everyone wants and nobody has capacity to produce.

```text
[Trigger: schedule]     0 7 * * 1   weekly, Monday 07:00
        ↓
[Data Source]           all repairs raised or closed in the period, with appointments and notes
        ↓
[Data Formatter]        the dozen fields that matter
        ↓
[Outcome Agent]         "Identify patterns by contractor, property archetype and job type.
                         Distinguish contractor performance from asset condition.
                         Cite the jobs behind every claim."
                         deliverables: contractor_findings, asset_findings, recommended_actions
        ↓
[Conditions]            any finding above the intervention threshold?
        ├── yes → [Gatekeeper] asset manager reviews → [System Update] raise the review case
        └── no  → continue
        ↓
[Reporter] → [Delivery]
```

Two design notes worth stealing. First, the objective demands a *distinction* — contractor failure versus asset condition — because the intervention differs completely and an unseparated "damp problem" analysis is useless. Second, every claim is cited to jobs, so the contract conversation opens with evidence rather than an assertion.

---

# Appendix F — Big-picture: from analysis to coordinated action

The most ambitious pattern, and the one to describe most carefully — the analysis half is available today; the intervention half is bounded by what has been certified to act.

```text
[Trigger: schedule]     0 4 * * 1   weekly
        ↓
[Data Source] × N       rent accounts, benefits, tenancy, repairs, contact history, third-sector referrals
        ↓
[Data Formatter]        household-level view
        ↓
[Think]                 cohort segmentation
        ↓
[Loop]                  per priority household
        └── [Outcome Agent]  "Assess this household against the poverty-reduction objective.
                              Recommend the coordinated set of interventions, in order,
                              with the evidence for each."
                              deliverables: household_assessment, intervention_plan
        ↓
[Gatekeeper]            support lead reviews the cohort plan
        ↓
[System Update]         create referral and support cases per approved plan
        ↓
[Delivery]              partner and team notifications
        ↓
[Reporter]              cohort briefing with expected outcomes
```

Be precise with customers about the line. Analysing many sources, segmenting a cohort and producing per-household intervention plans is available now — it is a headless Procedure with data sources, Think nodes and an Outcome Agent. What is bounded is the *acting*: every referral, every case, every notification happens through deterministic System Update and Delivery nodes the designer placed and a Gatekeeper approved. The agent recommends the plan; the Procedure executes it; a person authorised it. Letting the agent itself initiate those interventions mid-assessment is roadmap, earned per capability through certification.

---

# Appendix G — Patterns worth reusing

| Pattern | Shape | Where it earns its keep |
|---|---|---|
| **Fan-out read** | Trigger → several parallel Data Sources → Aggregator | Any investigation. Cuts run time to the slowest source |
| **Classify then branch** | Think (low creativity, structured) → Conditions | Routing without an agent's cost or latency |
| **Narrow then reason** | Data Source → Data Formatter → Think/Agent | The cheapest reliability improvement available |
| **Propose then approve then act** | Agent → Gatekeeper → System Update / Delivery | Anything consequential. The platform's core safety shape |
| **Case first** | System Update (create case) early, everything else references it | Whenever the obligation outlives the run |
| **Dry run then live** | System Update with dry run → review → switch off | Every new write, without exception |
| **Escalate rather than guess** | Agent deliverable declaring stated gaps + escalation on | Any evidential or regulatory output |
| **Headless analysis** | Schedule → reads → Agent → Reporter → Delivery | The work nobody has capacity to do by hand |
