# 01. Platform operating model

This module explains how to think about Autonomy before configuring it. It is written for consultants who must design a service that is understandable to residents, operational teams, security reviewers and engineers.

---

## 1. The hierarchy

Autonomy is organised around operational domains rather than isolated bots.

```text
Organisation
  └── Service area
        ├── Governed sources and policy packs
        ├── Ontology and semantic facts
        ├── Case types
        ├── Connectors and runtime access
        ├── Procedures and Canvas versions
        ├── Resident Experience contracts
        ├── Executions and XFlow
        ├── Cases, tasks, deadlines and evidence
        └── Releases, assurance and outcomes
```

### Organisation

The organisation is the security and administration boundary. Connector credentials, users, authentication methods, runtime policies and shared configuration ultimately belong to an organisation.

### Service area

A service area is an operational domain such as Housing, Revenues and Benefits, Planning or Waste. It creates a practical boundary for:

- sources and policy applicability;
- procedures and resident intents;
- case types;
- connector availability;
- assurance requirements;
- operating teams;
- service measures.

Do not use a service area merely as a navigation folder. It should represent a coherent service ownership boundary.

### Procedure

A procedure is a versioned way of delivering an outcome. It may be invoked by a resident experience, a trigger or another operational process. Its Canvas is the executable design.

### Resident Experience

The Resident Experience is a published interaction contract that determines what the resident can ask for, which facts are needed, what can be retrieved, what must be confirmed, when assurance is required and what is shown on completion.

It is not a separate business process. It is the resident-facing projection of the governed service and approved procedure.

### Case

A case is the durable operational record. It can outlive a conversation and a procedure execution. A single case may accumulate several executions, resident contacts, staff tasks, notes, evidence and deadlines.

### Execution

An execution is one run of a procedure. It records the exact nodes, inputs, outputs, branch choices, policy evidence, costs, waits and failures for that run.

---

## 2. Sources of truth

A super administrator must know which screen or object is authoritative for each concern.

| Concern | Source of truth | What not to use as the source of truth |
|---|---|---|
| Policy authority | Published policy pack and compiled decision model | Free text in a Canvas node |
| Service orchestration | Published or draft Procedure Canvas | A journey diagram in a slide deck |
| Resident questions and interaction | Published Resident Experience contract | Hard-coded demonstration content |
| Operational record | Case and case-type version | Conversation transcript alone |
| Execution evidence | STAR execution, node executions and XFlow snapshot | A success toast |
| External capability | Proven runtime handler plus configured connector | Connector catalogue card alone |
| Runtime permission | Published capability access policy and current scoped claims | A high global authentication level |
| Human accountability | Gatekeeper task, case task and recorded decision | An AI instruction saying “seek approval” |
| Released behaviour | Pinned release/version manifest where wired | Whatever happens to be on the current draft Canvas |
| Service performance | Persisted executions, cases and observed outcomes | Illustrative overview or ROI figures |

When two screens disagree, follow the persisted runtime evidence, not the most polished presentation.

---

## 3. The three operating planes

### 3.1 Design and governance plane

This is where administrators and service designers configure:

- sources;
- policy packs;
- controls and target decisions;
- case types;
- connector capabilities;
- authentication methods;
- runtime access policies;
- procedure Canvases;
- Resident Experience contracts.

The principal risk is over-automation of governance. AI may interpret and propose, but accountable people approve the policy meaning and service design.

### 3.2 Runtime plane

This is where Autonomy:

- receives a trigger or resident request;
- captures or retrieves facts;
- evaluates conditions and policies;
- calls AI;
- creates assets;
- reads and writes systems;
- pauses for approval or asynchronous work;
- creates cases;
- communicates results.

The runtime executes a directed acyclic graph. Nodes at the same dependency level may run in parallel. A branch prevents non-selected downstream paths from executing.

### 3.3 Operations and assurance plane

This is where operators:

- inspect executions in XFlow;
- work cases and tasks;
- approve or reject human-review items;
- retry failed steps;
- investigate data and policy decisions;
- monitor volumes and outcomes;
- compare versions and propose improvements.

Some operations, assurance, release, outcome and ROI surfaces remain less mature than the core execution and case spine. Consultants must distinguish operational evidence from illustrative product presentation.

---

## 4. Roles in a successful implementation

One person may hold several roles in a small programme, but the responsibilities should remain explicit.

| Role | Accountable for |
|---|---|
| Executive sponsor | Outcome, mandate, funding and risk appetite |
| Service owner | End-to-end service performance and operating model |
| Policy owner | Correct interpretation and approval of binding controls |
| Super administrator | Organisation setup, roles, connectors, authentication and runtime controls |
| Service designer | Resident and staff journeys, exceptions and accessibility |
| Procedure builder | Canvas implementation, mappings, logic and failure routes |
| Technical architect | Integration, environment, data, security and non-functional design |
| Casework lead | Case schema, statuses, tasks, ownership and operational hand-offs |
| Content designer | Resident-facing language and channel suitability |
| Assurance reviewer | Safety, privacy, policy conformance and release evidence |
| Operator | Live cases, approvals, incidents and service recovery |
| Data or benefits analyst | Baselines, measures, observed outcomes and value evidence |

A consultant should never accept “the AI owns it” as an accountability model.

---

## 5. The consultant discovery method

### 5.1 Start with an outcome statement

A useful statement identifies the user, result and boundary.

> Enable a council tenant to report damp and mould, identify immediate risk, create a governed hazard case, raise the appropriate inspection or work request and receive clear next steps without unnecessary authentication.

A weak statement simply names technology:

> Build a damp and mould chatbot.

### 5.2 Map the current service

Capture:

- entry channels;
- systems and spreadsheets;
- ownership by stage;
- hand-offs;
- policy decisions;
- data required;
- repeated resident contact;
- failure and exception volumes;
- statutory or service deadlines;
- existing assurance and approval points;
- communications;
- evidence of completion.

### 5.3 Identify the minimum viable service slice

Choose a bounded outcome that can work end to end. For example:

```text
Report hazard
→ establish property
→ assess immediate risk
→ create case
→ raise inspection
→ send confirmation
```

Do not begin with every possible housing interaction, every connector and every channel.

### 5.4 Build a decision inventory

For each decision, record:

| Field | Example |
|---|---|
| Business question | Does this report require an emergency response? |
| Required facts | hazard type, current danger, affected room, household vulnerability |
| Source | approved emergency repairs policy |
| Outcomes | emergency, urgent review, standard route |
| Can it be deterministic? | yes, where thresholds are explicit |
| Human review | required for ambiguous safeguarding or decant decisions |
| Operational owner | emergency repairs duty manager |

### 5.5 Build a capability inventory

For each external interaction, record:

| Need | Capability | Candidate system | Runtime truth |
|---|---|---|---|
| Locate property | `property.lookup` | MRI Housing | Live with setup |
| Create hazard case | `case.create` | Autonomy | First-party live |
| Raise job | `job.create` | MRI Housing | Live with setup, operation dependent |
| Notify resident | `communication.send` | GOV.UK Notify | Live with templates |
| Ask for a later photo | resident handback | Conversation Handback | Stub, redesign required today |

This exercise exposes where a beautiful journey depends on a capability that is not yet real.

---

## 6. Required design artefacts

A consultant should maintain the following compact artefacts. They can be stored in the repository, a project workspace or the client’s governed documentation system.

### Service charter

- outcome;
- scope and exclusions;
- users;
- channels;
- owner;
- measures;
- critical risks.

### Source register

- document or website;
- authority;
- owner;
- effective date;
- expiry/review date;
- jurisdiction;
- binding or supporting status.

### Decision and control register

- decision;
- controls;
- required facts;
- outcomes;
- human-review conditions;
- provenance.

### Fact and data plan

- semantic key;
- purpose;
- source;
- ask/retrieve/confirm/derive/staff;
- sensitivity;
- case mapping;
- retention;
- resident exposure.

### Connector matrix

- connector;
- environment;
- operation;
- inputs and outputs;
- authentication;
- runtime status;
- rate limits;
- failure route;
- owner.

### Assurance and entitlement model

- identity assurance;
- contact verification;
- service relationship;
- resource binding;
- accepted methods;
- field-level exposure;
- fallback.

### Procedure specification

- trigger;
- stages;
- branch conditions;
- policy checks;
- reads and writes;
- case behaviour;
- human review;
- communications;
- completion condition.

### Test and release record

- scenarios;
- expected paths;
- actual XFlow evidence;
- defects;
- approvals;
- pinned versions;
- rollback route.

### Operating runbook

- ownership;
- queues;
- failure recovery;
- connector outage handling;
- approval SLA;
- support contacts;
- incident thresholds;
- change process.

---

## 7. Super administrator setup sequence

Before a procedure builder starts work, a super administrator should confirm:

1. The organisation and service area exist.
2. Users and teams have appropriate roles.
3. Required sources can be uploaded or synchronised.
4. Policy owners are identified.
5. A case type exists or is planned.
6. Required connectors are installed in the correct environment.
7. Credentials and secrets are present and decryptable.
8. The actual runtime handlers are deployed.
9. Connector permissions and vendor scopes match the intended reads and writes.
10. Authentication methods are configured.
11. Runtime capability access policies are published where applicable.
12. Templates exist for GOV.UK Notify, SendGrid, PowerPoint or other generated content.
13. Approvers and operational queues exist.
14. Test data and safe fixtures are available.
15. An XFlow observer can inspect executions.
16. A rollback and manual fallback route is agreed.

Do not allow the first end-to-end test to be the first time these dependencies are checked.

---

## 8. Choosing automation boundaries

Use the following delegation model.

### Autonomous

Appropriate when:

- the rule is deterministic;
- the operation is reversible or low-risk;
- data is available and permitted;
- the service can explain the action;
- a clear failure route exists.

### Autonomous with notification

Appropriate when:

- the action is routine but operational visibility is valuable;
- a team needs awareness rather than approval;
- failures can be recovered after the event.

### Human approval

Appropriate when:

- the action has significant legal, financial or reputational consequence;
- the policy explicitly requires judgement;
- data is ambiguous or incomplete;
- a public statement will be published;
- the output changes a sensitive record;
- the service is in early controlled rollout.

### Human-only

Appropriate when:

- the decision cannot safely be delegated;
- the resident’s circumstances require professional judgement;
- safeguarding, coercion, capacity or serious harm is involved;
- the external system operation is not supported;
- the service cannot establish entitlement.

The correct goal is not maximum autonomy. It is the highest safe and useful level of delegation.

---

## 9. Common architectural mistakes

| Mistake | Consequence | Better approach |
|---|---|---|
| Starting from the node palette | Flow becomes technology-led and misses service obligations | Start from outcome, decisions and facts |
| Treating policy text as a complete journey | Authentication, operations and exceptions are omitted | Combine policy with service and capability design |
| Using AI for explicit thresholds | Non-determinism where a simple rule is available | Use Conditions, Router or Policy check |
| Treating identity as universal entitlement | Cross-service data can be exposed improperly | Require scoped relationships and resource bindings |
| Putting every resident question on the Canvas | Conversation and operational workflow become tangled | Use the Resident Experience contract for interaction |
| Assuming an installed connector can do every operation | Runtime returns dry-run or fixture output | Check the runtime matrix and smoke-test the operation |
| Completing without a case | Long-running obligations disappear after execution | Create or update a durable case |
| Happy-path-only design | Failures turn into unowned incidents | Add explicit failure, review and recovery routes |
| No version record | Behaviour cannot be reconstructed | Pin and document policy, Canvas and contract versions |
| No operating owner | Approvals and cases stall | Define teams, queues and SLAs before launch |

---

## 10. Definition of a consultant-ready service

A service is ready for formal test when:

- its outcome and exclusions are explicit;
- all binding sources have owners and dates;
- controls and decisions have been reviewed;
- every required fact has a purpose and acquisition method;
- sensitive capabilities have an access and assurance design;
- every connector operation has a truthful runtime status;
- the Canvas has no unexplained nodes or branches;
- every write has an idempotency, dry-run or recovery strategy;
- a case captures continuing obligations;
- human-review routes have owners;
- resident wording is reviewed;
- normal and exceptional scenarios are documented;
- XFlow can explain the run;
- operators know what to do when it fails.
