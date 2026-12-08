# Autonomy Super Admin and Consultant Training Manual

**Product:** Made Tech Autonomy  
**Audience:** super administrators, service designers, consultants, technical architects, policy owners and operational leads  
**Implementation baseline:** `main` at 30 July 2026  
**Purpose:** enable a trained consultant to design, configure, test and operate sophisticated services without confusing available product configuration with proven runtime behaviour.

---

## 1. What this manual is for

This is not a tour of buttons. It is a practical operating manual for people who need to turn a service problem into a governed, executable Autonomy service.

By the end of the manual, a practitioner should be able to:

- structure an organisation into coherent service areas;
- add and govern knowledge, policy and procedure sources;
- derive controls, decisions, required facts and suggested service stages;
- define case types and map procedure outputs into durable cases;
- build and edit complex procedures on the Canvas;
- retrieve information from several systems in parallel;
- branch deterministically or use AI-assisted classification where appropriate;
- aggregate and reshape data;
- iterate over collections safely;
- analyse information with AI;
- generate reports, PowerPoint decks, Gamma presentations, videos and audio;
- pause for accountable human approval;
- update supported systems and create operational work;
- deliver outputs through Teams, Slack, email, GOV.UK Notify, WhatsApp, SMS or LinkedIn;
- design resident-facing experiences that ask only for unresolved information;
- apply proportionate identity assurance and resource-specific account binding;
- run, inspect, retry and explain a procedure through XFlow;
- distinguish live functionality from fixture-backed, configuration-only and planned functionality;
- hand a service over with enough evidence, documentation and operating discipline for another team to run it.

The intended standard is that a consultant can explain not only **what** a node does, but **why it belongs in the service, what data it consumes, what it produces, what can fail, how it is governed and how the result will be operated**.

---

## 2. The defining product model

Autonomy is a governed service operating system. It brings together:

```text
Approved knowledge and policy
        +
Semantic facts and service decisions
        +
Connected-system capabilities
        +
Case configuration
        +
Runtime access and assurance rules
        ↓
Editable Procedure Canvas
        ↓
Resident, staff and system execution
        ↓
Durable cases, communications, assets and evidence
        ↓
XFlow trace, review and improvement
```

The **Procedure Canvas remains the authoritative, editable definition of how the service operates**. Autonomy may generate a suggested first flow into the Canvas, but it does not replace the Canvas with another authoring model.

The Canvas is where policy, data, AI, logic, human judgement, system actions and delivery become one inspectable service.

---

## 3. Read the product truthfully

Autonomy currently contains a mixture of mature runtime capabilities, bounded vertical slices, deterministic fixtures and future-facing configuration. This manual uses the following labels throughout.

| Label | Meaning | How a consultant should treat it |
|---|---|---|
| **LIVE** | The Canvas execution path calls a real internal service or external API and persists a genuine result. | Suitable for a controlled implementation after environment-specific testing. |
| **LIVE WITH SETUP** | The handler is real, but credentials, templates, permissions, mappings or service configuration are required. | Complete the setup checklist and run a real smoke test before committing to the design. |
| **FIRST-PARTY** | The capability is implemented inside Autonomy, for example case creation and execution evidence. | Treat as a native platform capability, still subject to case schema and permissions. |
| **FIXTURE-BACKED** | The flow executes and returns deterministic-shaped data, but no customer system is called. Outputs are explicitly marked `fixture: true`. | Useful for design and demonstration only. Never describe the result as a production integration. |
| **CONFIGURATION-ONLY** | A connector or node can be selected and configured, but the STAR executor does not perform the advertised external operation. | Use for architecture and backlog planning, not a live service commitment. |
| **STUB** | The node records that a conceptual step occurred but does not perform the real round trip or external action. | Do not rely on it for resident contact, escalation or operational completion. |
| **PROTOTYPE SURFACE** | The screen may present realistic information or local actions without being the authoritative operational control plane. | Validate against XFlow, cases, procedure versions and persisted configuration. |

A connector card appearing in the catalogue does **not** by itself prove that a procedure can execute that connector. The runtime matrix in [04-connectors-assets-and-delivery.md](04-connectors-assets-and-delivery.md) is the working source for consultant training.

---

## 4. The consultant delivery lifecycle

A good Autonomy implementation follows a disciplined lifecycle. Do not begin by dragging nodes onto a blank Canvas.

| Stage | Consultant objective | Principal output |
|---:|---|---|
| 1. Frame | Define the service outcome, boundaries, users and measurable problem. | Service charter and success measures. |
| 2. Discover | Understand current journeys, systems, teams, failure demand, legal duties and exceptions. | Current-state service map and evidence register. |
| 3. Govern | Add sources, establish authority and approve policy controls and decisions. | Published policy context with provenance. |
| 4. Model information | Identify the minimum facts, evidence and case data needed to deliver the outcome. | Semantic fact and case mapping plan. |
| 5. Design access | Decide which runtime may use each dataset and what identity, relationship or resource binding is required. | Capability access and assurance profile. |
| 6. Connect | Confirm which reads, writes, assets and delivery channels are genuinely available. | Connector capability matrix and environment checklist. |
| 7. Shape the procedure | Generate or sketch a first procedure, then review it on the Canvas. | Governed draft Canvas. |
| 8. Build | Configure nodes, mappings, branches, failure routes, human review and communications. | Executable procedure and Resident Experience contract. |
| 9. Test | Exercise normal, exceptional, safety, authentication and connector-failure routes. | Test evidence and defect log. |
| 10. Release | Pin versions, approve the service and deploy the required functions, secrets and migrations. | Release record and rollback plan. |
| 11. Enable | Train operators, caseworkers, approvers and service administrators. | Role-based training and operating procedures. |
| 12. Improve | Use cases, XFlow traces, review decisions and service evidence to propose controlled changes. | Improvement backlog and approved diffs. |

The delivery lifecycle prevents a common failure mode: a technically impressive flow that cannot be operated, justified or safely changed.

---

## 5. The manual structure

| Module | What it teaches |
|---|---|
| [01-platform-operating-model.md](01-platform-operating-model.md) | How Autonomy is organised; sources of truth; consultant roles; delivery and governance artefacts. |
| [02-train-policy-cases-and-access.md](02-train-policy-cases-and-access.md) | How to train a service, turn policy into executable requirements, configure cases and design assurance. |
| [03-procedure-canvas-masterclass.md](03-procedure-canvas-masterclass.md) | How the Canvas executes; variables, branching, parallelism, loops, aggregation, AI, human review and reusable routines. |
| [04-connectors-assets-and-delivery.md](04-connectors-assets-and-delivery.md) | The current runtime truth for data sources, updates, assets, payments and delivery channels. |
| [05-resident-experience-and-casework.md](05-resident-experience-and-casework.md) | How the resident front end, procedure, assurance claims, account binding, cases and human work fit together. |
| [06-advanced-build-patterns.md](06-advanced-build-patterns.md) | Worked patterns for multi-system reporting, housing services, decisioning, asset generation and cross-channel delivery. |
| [07-testing-operations-and-enablement.md](07-testing-operations-and-enablement.md) | How to test, debug, release, operate, train and hand over a service. |
| [APPENDIX-RUNTIME-REFERENCE.md](APPENDIX-RUNTIME-REFERENCE.md) | Compact node, token, connector and status reference for use during builds. |

---

## 6. A ten-minute mental model

Every robust procedure can be understood as six questions.

### 6.1 What starts it?

Examples:

- a resident begins a conversation;
- a webhook arrives;
- a record changes;
- a schedule is reached;
- an administrator runs the procedure manually.

### 6.2 What information does it need?

Information may be:

- supplied in the trigger;
- asked of a resident;
- retrieved from one or more systems;
- derived by AI;
- aggregated from several branches;
- supplied by a human reviewer;
- taken from an existing case.

### 6.3 What decisions must it make?

Use deterministic Conditions and Routers for explicit rules. Use Policy checks for governed business decisions. Use AI-assisted routing only where semantic judgement is genuinely required and an acceptable fallback exists.

### 6.4 What work must it perform?

Examples:

- create a case;
- create or update a job;
- add a Notion page;
- update Productboard;
- generate a PowerPoint deck;
- create a payment;
- pause for approval.

### 6.5 Who needs to know?

Delivery can include Teams, Slack, email, GOV.UK Notify, WhatsApp, SMS, LinkedIn or the Autonomy content library. A generated asset is normally delivered by placing its URL in the downstream message.

### 6.6 How will it be explained and recovered?

Every important branch needs:

- an explicit success condition;
- an explicit failure or review route;
- enough persisted evidence to explain what happened;
- a safe retry or manual recovery mechanism;
- a durable case where the service obligation outlives the execution.

---

## 7. Worked orientation: a multi-system executive briefing

The following pattern demonstrates the breadth of the working Canvas without relying on a resident journey.

```text
Manual or scheduled trigger
        ↓
HubSpot Data Source ─────────┐
Linear Data Source ──────────┼── Aggregator or Reporter
Productboard Data Source ────┘          ↓
                                   Think: analyse risks,
                                   dependencies and actions
                                          ↓
                               Human in the Loop: approve
                                   ┌──────┴────────┐
                                   ↓               ↓
                          PowerPoint asset    Notion page
                                   ↓               ↓
                              Teams message    Email summary
```

This pattern can:

1. retrieve live HubSpot, Linear and Productboard data;
2. run the independent reads in parallel because they sit at the same DAG level;
3. normalise selected fields with Data Formatter nodes;
4. combine outputs with an Aggregator or have Reporter synthesise a destination-aware report;
5. ask a Think node to identify themes, risks and decisions;
6. pause for human approval;
7. generate a template-faithful PowerPoint deck;
8. create a Notion page containing the approved content;
9. send a Teams and email message containing the summary and asset links;
10. preserve node inputs, outputs, costs, branches and failures in XFlow.

The same composition model applies to public services: replace the GTM data sources with a resident trigger, MRI Housing, policy decisions, case creation and GOV.UK Notify.

---

## 8. Golden rules for service builders

1. **Start with an outcome, not a node.** A procedure exists to deliver a service result.
2. **Treat the Canvas as executable architecture.** Every edge creates a dependency and every branch needs an operational meaning.
3. **Use live runtime truth, not catalogue aspiration.** Confirm the handler before promising an integration.
4. **Ask only for unresolved facts.** Retrieve or derive data where it is authoritative, permitted and timely.
5. **Identity is not entitlement.** Strong identity does not automatically grant access to every housing, benefits, tax or case record.
6. **Bind access to the resource.** A rent account, claim, property or case may require its own verified relationship.
7. **Fail closed for sensitive data.** No published access policy means deny, not best effort.
8. **Make human judgement visible.** Use a Gatekeeper or case task where accountability cannot be delegated.
9. **Do not hide uncertainty inside AI prompts.** Branch low-confidence or policy-sensitive outputs to review.
10. **Generate aggressively; publish conservatively.** Suggested procedures and experiences are drafts until reviewed.
11. **Design recovery while designing the happy path.** Connector errors, missing facts and rejected outputs are normal service conditions.
12. **A completed execution is not always a completed public-service obligation.** Use durable cases for work that continues.
13. **Use XFlow as evidence.** Debug from persisted inputs and outputs rather than assumptions.
14. **Keep documentation version-aware.** Record the policy, Canvas, case type, connector and Resident Experience versions used.
15. **Leave the service easier to operate than you found it.** Training, ownership and runbooks are part of the build.

---

## 9. Current high-level capability boundary

The platform's strongest working spine is:

- governed sources and policy packs;
- human-approved controls and deterministic policy evaluation;
- persisted procedures on an editable Canvas;
- real STAR execution and node-level XFlow;
- live AI analysis;
- live logic, formatting, aggregation and reporting primitives;
- selected live data connectors and system updates;
- first-party case creation and casework;
- resident invocation contracts and progressive fact capture;
- human approval and execution resume;
- selected live asset generation and delivery channels;
- version and assurance foundations.

Areas that still require careful qualification include:

- catalogue connectors without a STAR runtime handler;
- long-duration Delay behaviour;
- external writes inside Loop bodies;
- operational resident handback and escalation nodes;
- real child-procedure invocation from a Procedure Invocation node;
- automatic enforcement of the runtime capability gateway before every connector operation;
- Word, PDF, Synthesia and several other asset cards;
- release, assurance, outcomes and ROI screens that are not yet the complete authoritative operating plane.

This manual teaches the working product while making those boundaries explicit.
