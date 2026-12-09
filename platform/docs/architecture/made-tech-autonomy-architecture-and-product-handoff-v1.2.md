# Made Tech Autonomy: Architecture and Product Handoff

**Version:** 1.2  
**Date:** 10 August 2026  
**Owner:** Made Tech, Autonomous Public Services  
**Status:** Current product and architecture reference  
**Supersedes:** Version 1.1

## Purpose of this document

This document captures the current architectural and product model for Made Tech Autonomy. It is intended to be:

- pasted into a new AI conversation as authoritative context;
- shared with engineers, product managers, service designers, delivery consultants and executives;
- used to explain how the product fits together;
- used to distinguish shipped capability from bounded capability and target architecture;
- used as a reference when changing the Service Builder, Procedure Canvas, Resident Experience, connectors, Outcome Agent or runtime controls.

Autonomy has evolved materially since version 1.0. The main additions are:

- a canonical hierarchy of **Service Area → Service → Procedure → Canvas**;
- an outcome-first, guided **Service Builder** that creates a complete service rather than exposing every platform concept separately;
- a source-grounded **Service Architect** that proposes an explainable Service Plan;
- generated, governed procedures placed into the existing authoritative Canvas;
- service-level access design, rich resident components and progressive authentication;
- live MRI Housing / AccuServ integration for a bounded set of repair operations;
- typed connector capability contracts;
- the **Outcome Agent**, a bounded agentic primitive that can pursue an outcome inside a governed Procedure;
- Agent Contracts, capability certification, simulation, Gatekeeper approval, XFlow audit, operational controls and evidence export;
- whole-Service readiness and immutable release foundations;
- a higher-fidelity, coherent Service workspace.

Version 1.2 records the maturation of the Outcome Agent from a governed shell into a working investigative agent:

- the agent runtime now reasons over the **actual content** of its observations, schema-projected and size-bounded, with a strict split between what the model may read and what the shared audit ledger may retain;
- **Agent Deliverables**: contracts declare the artefacts an agent must hand back (for example a timeline of events, an investigation finding and a draft resident response), completion is evidence-gated on them, and downstream Canvas nodes consume them as ordinary variables;
- upstream Procedure outputs are genuinely readable by the agent, with node-derived read capabilities registered and certified through the capability registry;
- the designer's authority choices, decision-area policy and human-escalation setting are **enforced at run time**, with every permission and control decision persisted on the action record;
- long runs execute as **resumable wall-clock slices** against one durable run, so platform invocation limits no longer truncate an investigation;
- a resident-facing artefact drafted under approval-required raises a real Gatekeeper approval and suspends the Procedure before anything can be sent;
- **live XFlow**: per-phase events, running totals (actions, sources, records, systems, artefacts, tokens, cost, elapsed) streamed over realtime rather than polled;
- schema and type regressions for the agent runtime are enforced in CI against a real Postgres and real Deno.

The document distinguishes between:

- the **service design experience** used to create and govern a service;
- the **resident or citizen experience**;
- the **knowledge and policy layer**;
- the **real-time conversation and capability runtime**;
- the **Procedure Canvas and durable workflow runtime**;
- the **Outcome Agent runtime**;
- the **connectors and capability gateway**;
- the **case, evidence, assurance, simulation, release and audit controls** that make the platform trustworthy.

The central idea remains:

> Autonomy is not a collection of hardcoded chatbots, disconnected AI tools or scripted workflows. It is a governed public-service operating platform in which approved knowledge, service intent, policy, procedures, connector capabilities, access rules and bounded agents combine to understand a need, make permitted decisions, perform controlled work and deliver an accountable outcome.

---

# 0. Revision history

| Version | Date | Summary |
|---|---|---|
| 1.0 | July 2026 | Established the distinction between conversation, policy, procedures, connectors and durable workflows. |
| 1.1 | 4 August 2026 | Adds the canonical Service model, guided Service Builder, Service Architect v2, service-scoped access and Resident Experience compilation, MRI execution profile, Outcome Agent architecture, simulation, operational controls and updated implementation truth. |
| 1.2 | 10 August 2026 | Outcome Agent becomes operational: content-bearing observations with a disclosure/audit redaction split, Agent Deliverables with evidence-gated completion, runtime-enforced decision areas and authority, sliced resumable runs, approval-suspended resident-facing drafts, live streamed XFlow telemetry, node-capability registration and certification, and CI-enforced schema/type regression for the agent runtime. Updated implementation truth and gaps. |

## 0.1 What changed conceptually

Version 1.0 described a capable architecture but still reflected a product that had evolved capability by capability. Version 1.1 makes the composition model explicit:

```text
Service outcome
+ governing material
+ selected systems and shipped capabilities
+ local organisational decisions
+ access and interaction requirements
        ↓
Explainable Service Plan
        ↓
Generated suggested Procedures
        ↓
Authoritative editable Canvases
        ↓
Compiled Resident Experience, case and staff behaviour
        ↓
Simulations and immutable release
        ↓
Conversation, deterministic workflow and bounded agent execution
```

The complexity still exists. The product now aims to derive and compose it rather than requiring a service designer to assemble every intermediate artefact manually.

## 0.2 Product truth labels

This document uses four labels where implementation maturity matters.

| Label | Meaning |
|---|---|
| **SHIPPED** | Code and product surfaces exist in the main repository. Environment-specific deployment and configuration may still be required. |
| **LIVE WITH SETUP** | A real adapter or runtime exists, but credentials, mappings, permissions, templates or customer-specific endpoint validation are required. |
| **BOUNDED** | A coherent, governed vertical slice exists, but its authority, adapters or supported operations are intentionally constrained. |
| **TARGET** | The intended architecture or product behaviour, not a claim that every path is currently operational. |

A logo, connector card or authoring option is not proof of a working production integration.

---

# 1. The simplest mental model

Autonomy has four related jobs:

1. **Help a team design and govern a complete public service.**
2. **Understand and interact with a resident, citizen or staff user in real time.**
3. **Execute durable, controlled work.**
4. **Allow a bounded agent to pursue an outcome where a fixed internal route is not sufficient.**

These jobs use different product and runtime models.

```text
Service designer
        ↓
Guided Service Builder
        ├── Outcome and audience
        ├── Governing material
        ├── Systems and capabilities
        ├── Service Plan
        ├── Organisational decisions
        ├── Access and resident components
        └── Suggested Procedures
                    ↓
             Procedure Canvas
          authoritative definition
                    ↓
        ┌───────────┼────────────┐
        ↓           ↓            ↓
Resident or      Deterministic  Outcome Agent
staff runtime    workflow       bounded runtime
        │           │            │
        └───────────┴────────────┘
                    ↓
        Cases, system actions, evidence,
        communications and outcomes
```

The core boundaries are:

- The **Service Builder is not a second runtime**. It composes and proposes the service.
- The **conversation is not the DAG**. It understands, gathers, retrieves, confirms and invokes.
- The **Outcome Agent is not the whole service**. It is one bounded primitive inside a governed Procedure.
- The **Canvas remains authoritative**. Generated flows are suggestions until reviewed and accepted.
- A **connector capability is not permission**. Availability, certification, runtime access and current assurance must all be satisfied.
- **Identity is not entitlement**. Knowing who someone is does not prove their relationship to a particular record.

---

# 2. Canonical product hierarchy

The canonical hierarchy is:

```text
Organisation
│
├── Service Areas
│   ├── Housing
│   ├── Revenues and Benefits
│   ├── Planning
│   ├── Waste
│   ├── Social Care
│   └── Other public services
│
├── Services
│   ├── Damp and mould reporting and resolution
│   ├── Housing repairs
│   ├── Pay rent
│   ├── Give notice to quit
│   └── Other complete public-facing capabilities
│
├── Procedures
│   ├── Report a hazard
│   ├── Investigate a hazard
│   ├── Arrange temporary accommodation
│   ├── Check case status
│   └── Other independently executable flows
│
└── Canvases
    ├── Nodes
    ├── Edges and routes
    ├── Policy checks
    ├── Data reads
    ├── System actions
    ├── Human gates
    ├── Outcome Agents
    └── Completion and evidence
```

## 2.1 Service Area

A Service Area is an organisational and policy domain, such as Housing.

It provides shared context for:

- ownership;
- teams and roles;
- policy packs;
- authentication methods;
- connector availability;
- service settings;
- case types;
- common vocabulary;
- reporting and governance.

A Service Area is not itself a resident journey.

## 2.2 Service

A Service is the complete capability the organisation commissions, governs, operates and improves.

Examples:

- Damp and mould reporting and resolution
- Give notice to quit
- Pay rent
- Report a missed bin
- Apply for Council Tax support

A Service composes:

- outcome, audience, owner and channels;
- governing sources;
- policy pack and decision model;
- one or more Procedures;
- selected systems and capabilities;
- access requirements;
- resident interaction components;
- authentication methods;
- case and staff behaviour;
- simulations;
- publication and release state.

The Service is the primary product workspace. It should reduce the need to move manually between Train, Procedures, connectors, Resident Experience and assurance.

## 2.3 Procedure

A Procedure is an independently versioned, executable operational flow within a Service.

A Procedure has:

- resident or staff-facing purpose;
- invocation contract;
- policy and decision bindings;
- permitted capabilities;
- an authoritative Canvas;
- case mappings;
- access and assurance context;
- failure and human-review routes;
- completion conditions;
- version and release state.

A Service may contain one Procedure or several.

## 2.4 Canvas

The Canvas is the visual and executable definition of a Procedure.

It is where service designers inspect and edit:

- dependencies;
- sequencing;
- branches;
- policy checks;
- system reads and writes;
- AI-assisted steps;
- Outcome Agents;
- human approvals;
- notifications;
- evidence;
- exceptions;
- completion.

Autonomy may generate a first Canvas. It must not silently overwrite an existing Canvas.

---

# 3. The Service Builder

## 3.1 Why the Service Builder exists

Autonomy contains many architecturally valid concepts:

```text
Sources
→ policy packs
→ controls
→ decisions
→ facts
→ case types
→ connectors
→ access policies
→ Procedures
→ Canvas nodes
→ Resident Experience contracts
→ simulations
→ releases
```

Those concepts are necessary for governance and runtime safety. They should not all be mandatory starting points for the service designer.

The Service Builder provides the missing composition layer.

## 3.2 Current guided journey

The guided Service workspace is organised around:

1. **Overview**
2. **Policy & evidence**
3. **Systems**
4. **Service plan**
5. **Decisions**
6. **Build & test**

The Service card provides direct routes to:

- Guided setup
- Prepare Experience
- Generate Canvas
- Canvas
- Access
- Experience
- Simulations
- Publish

Canvas and Experience are procedure-aware:

- with no attached Procedure, the action is unavailable;
- with one attached Procedure, it opens that Procedure directly;
- with several Procedures, the user chooses the relevant one.

## 3.3 Outcome-first creation

A service begins with:

- its name;
- the outcome it should achieve;
- who it is for;
- initial channels.

The designer then adds:

- governing material;
- systems involved;
- local instructions Autonomy cannot infer from policy or capability metadata.

The normal journey does not begin with a blank Canvas.

## 3.4 Guided, not chat-only

Conversation can help the designer express intent and request changes, but it is not the sole authoring interface.

Use conversation for:

- describing the desired outcome;
- adding local constraints;
- asking Autonomy to reconsider a proposal;
- explaining why something was inferred;
- proposing a change in natural language.

Use structured views for:

- reviewing source coverage;
- selecting systems;
- approving organisational decisions;
- inspecting capability use;
- comparing versions;
- setting access;
- reviewing the Canvas;
- running simulations;
- publishing.

The product principle is:

> Use conversation to describe and modify the service. Use structured views to understand, govern, edit, test and approve it.

---

# 4. The Service Architect and Service Plan

## 4.1 Service Architect

The Service Architect is the source-grounded design capability behind the Service Builder.

It loads:

- the Service outcome and audience;
- linked governing sources and indexed passages;
- selected systems;
- shipped capability metadata;
- existing Procedures;
- approved policy analysis where available;
- confirmed organisational decisions;
- local design instructions.

It returns a structured Service Plan.

## 4.2 Service Plan

The Service Plan is an intermediate, explainable design artefact. It is not the executable Procedure.

It can contain:

- service summary;
- stages;
- required facts;
- acquisition methods;
- policy and organisational decisions;
- deadlines and clocks;
- system use;
- evidence requirements;
- communications;
- human-review requirements;
- resident interaction components;
- authentication recommendations;
- proposed Procedures;
- tests and readiness gaps.

## 4.3 Minimum-sufficient information planning

Every required fact should be assigned an acquisition method:

```text
retrieve
confirm
derive
ask
evidence
staff supplied
human review
not required
```

The preferred order is:

1. retrieve from an authoritative system where permitted;
2. confirm information when the resident should verify it;
3. derive from approved policy logic;
4. use evidence already supplied;
5. use staff or professional judgement;
6. ask the resident only where necessary.

This turns "do not ask twice" from a writing preference into a service design rule.

## 4.4 Service Architect v2 quality controls

The current Service Architect design includes:

- business-facing labels rather than raw connector keys;
- explicit use or exclusion of each governing source;
- explicit use or exclusion of each selected system;
- source-grounded explanations for material sections;
- a complete resident journey requirement for resident-facing services;
- deterministic quality checks;
- a corrective model pass where the first output is weak or blocked;
- a readiness result that treats incomplete plans as incomplete;
- retained generation evidence, including prompts, source and system coverage, model output and quality findings.

The business interface should show what the plan means. Technical identifiers and raw model structures belong behind progressive disclosure.

## 4.5 Organisational decisions

Autonomy should infer what policy and capability metadata safely establish. It should surface only choices that require local accountability.

Examples:

- which team owns a decant approval;
- whether a local service standard is stricter than the statutory minimum;
- which failure route applies when no appointment is available;
- whether an optional evidence type is requested;
- who may approve a high-impact action.

These decisions are structured, reviewable and unpublished until confirmed.

---

# 5. Knowledge, policy and governance

## 5.1 Train is a capability, not a prerequisite application

"Train" remains a useful architectural concept. It is the governed process of teaching Autonomy how a service is meant to operate.

However, normal service creation should let the designer add and link governing material inside the Service context. They should not need to understand the entire organisation-wide knowledge application before creating a service.

Organisation-wide knowledge governance remains available for:

- source ownership;
- classification;
- versioning;
- precedence;
- publication;
- change impact;
- reuse across Services.

## 5.2 Knowledge sources

Sources may enter through:

- document upload;
- pasted text;
- a webpage;
- website synchronisation;
- SharePoint, Google Drive, Box or another repository;
- an API or managed feed.

Each source needs classification across several dimensions.

### Content type

Examples:

- primary legislation;
- secondary legislation;
- statutory guidance;
- central-government policy;
- local policy;
- organisational policy;
- regulator requirement;
- Ombudsman determination;
- procedure;
- operational guidance;
- service standard;
- safeguarding protocol;
- resident guidance;
- form;
- template;
- evidence checklist;
- research;
- audit or Test and Learn material.

### Issuing authority

Examples:

- Parliament;
- UK Government;
- regulator;
- Ombudsman;
- court or tribunal;
- local authority;
- housing provider;
- partner organisation;
- internal service team;
- supplier;
- professional body.

### Binding status

Examples:

- legally binding;
- statutorily required;
- organisationally mandatory;
- contractually binding;
- approved guidance;
- recommended practice;
- informative;
- unverified draft.

### Purpose

A source may be allowed to:

- answer questions;
- determine scope;
- determine eligibility;
- determine urgency;
- start a clock;
- specify evidence;
- define resident wording;
- define an operational requirement;
- support citations;
- provide background context without controlling a decision.

### Scope

A source may apply to:

- the whole organisation;
- one Service Area;
- one Service;
- one Procedure;
- one decision;
- one channel;
- one jurisdiction;
- one resident or tenancy type;
- one date range.

### Lifecycle

Each source should retain:

- version;
- effective date;
- expiry date;
- review date;
- owner;
- reviewer;
- status;
- supersession relationship;
- checksum;
- source URI;
- citation rules.

## 5.3 Indexing is not authority

Ingestion:

1. obtains content;
2. creates or updates a governed source record;
3. extracts text;
4. splits it into meaningful chunks;
5. creates embeddings;
6. stores retrievable chunks;
7. links chunks to the governed source;
8. records provenance and indexing state.

Indexing makes a source available for retrieval and citation. It does not automatically make the source authoritative for decisions.

## 5.4 Policy packs

A policy pack is an approved, versioned bundle of governing sources.

It determines:

- which sources are active;
- precedence;
- authority and binding status;
- jurisdiction;
- effective dates;
- ownership;
- approval;
- published version.

Example:

```text
Awaab's Law Housing Hazards Pack
├── legislation and regulations
├── statutory guidance
├── local damp and mould policy
├── emergency escalation procedure
├── resident communication standard
└── Test and Learn evidence
```

## 5.5 Decision models

A decision model is the executable interpretation of an approved policy pack.

It defines:

- target decisions;
- relevant facts;
- evidence and confidence requirements;
- deterministic rules;
- outcomes;
- deadlines;
- exception paths;
- human-review conditions;
- source citations.

AI can extract and propose. Accountable people approve the model. Deterministic code evaluates published rules where a deterministic rule exists.

## 5.6 Ontology

The ontology provides stable concepts across services and systems.

Examples:

```text
resident
tenancy
property
rent account
repair
hazard
vulnerability
case
payment
appointment
evidence
statutory deadline
```

It supports:

- intent resolution;
- fact extraction;
- source classification;
- connector mapping;
- field mapping;
- procedure reuse;
- cross-service consistency.

---

# 6. From Service Plan to Procedure Canvas

## 6.1 Generated Procedures

The Service Plan can propose one or more Procedures.

Generation:

1. loads the latest Service Plan;
2. requires a suitable published policy model where policy decisions are needed;
3. creates missing draft Procedures;
4. attaches them to the Service;
5. constructs a suggested flow using supported Canvas node types;
6. records policy and generation provenance;
7. applies the flow only to a newly created, empty draft Canvas;
8. reports success or gaps per Procedure.

## 6.2 Generated node principles

Generated nodes should:

- use existing supported node types;
- be marked as suggestions;
- retain origin and provenance;
- show visible policy checks;
- show explicit human-review routes;
- identify unconfigured or unavailable capabilities as readiness gaps;
- remain editable;
- never hide a consequential decision inside an opaque prompt.

## 6.3 Canvas governance

A service designer can:

- inspect;
- edit;
- reconnect;
- delete;
- lock;
- accept;
- reject;
- simulate;
- publish.

Regeneration should produce a controlled difference, not overwrite accepted work.

A future change proposal should distinguish:

- unchanged generated content;
- upstream policy change;
- connector capability change;
- local designer edit;
- locked content;
- conflict;
- invalidated mapping.

---

# 7. Three execution modes

Autonomy now has three principal execution modes.

## 7.1 Conversation and Resident Experience runtime

Best for:

- resolving the user's goal;
- interpreting natural language;
- extracting facts;
- retrieving safe information;
- deciding what to ask next;
- rendering structured controls;
- progressive authentication;
- starting or resuming work;
- providing explanations and status.

## 7.2 Procedure runtime

Best for:

- controlled dependencies;
- deterministic checks;
- policy gates;
- case creation;
- system writes;
- notifications;
- payments;
- external callbacks;
- waiting states;
- statutory clocks;
- retries;
- human approvals;
- evidence packs;
- auditable completion.

## 7.3 Outcome Agent runtime

Best for a bounded objective where the exact internal sequence cannot be fully fixed in advance, but the scope, capabilities, authority, limits and completion conditions can be fixed.

Examples:

- gather information from several approved sources until an evidence threshold is met;
- investigate why a case is stalled and propose the next permitted action;
- reconcile conflicting records and escalate when a safe resolution cannot be reached;
- coordinate a bounded set of certified reads and approved actions to achieve a specified operational outcome.

The Outcome Agent does not replace deterministic workflow. A Procedure decides where agentic behaviour is appropriate and contains it within an inspectable service architecture.

---

# 8. Resident Experience

## 8.1 What it is

The Resident Experience is a published projection of:

- the approved Procedure;
- policy and decision requirements;
- the minimum-sufficient information plan;
- selected connector capabilities;
- service-level interaction requirements;
- access and assurance policies;
- accessible fallbacks.

It is not a second Procedure.

## 8.2 Adaptive interaction

The runtime may:

- answer;
- ask;
- retrieve;
- confirm;
- derive;
- request evidence;
- authenticate;
- bind a record;
- offer an appointment;
- request payment;
- show status;
- hand off to a human;
- invoke or resume a Procedure.

The detailed sequence can adapt to what is already known.

## 8.3 Rich resident components

The service design can compile into components such as:

- immediate safety interrupt;
- address and UPRN lookup;
- yes/no, single-select and multi-select;
- structured description;
- confirmation of known information;
- photo, video and document upload;
- live appointment selection;
- identity verification;
- account, claim, property, repair or case binding;
- payment;
- review and submission summary;
- status tracking;
- human and accessible support.

An evidence requirement should create an upload control. A scheduling requirement should create an appointment control. A protected capability should trigger verification at the point it is needed.

## 8.4 Minimum friction

The runtime should not:

- authenticate at entry without a need;
- ask for information an authoritative system already holds;
- reveal protected information before entitlement is established;
- force every journey into one form sequence;
- ask residents to provide operational outcomes only staff or systems can know.

## 8.5 Structured UI actions

The backend returns channel-neutral actions rather than prose alone.

Example:

```json
{
  "type": "file_upload",
  "id": "hazard_photo",
  "label": "Add a photograph if you can",
  "required": false,
  "accept": ["image/jpeg", "image/png", "application/pdf"]
}
```

Example:

```json
{
  "type": "appointment",
  "id": "inspection_slot",
  "label": "Choose an inspection appointment",
  "slots": [],
  "fallback": "human_support"
}
```

Example:

```json
{
  "type": "identity_check",
  "id": "rent_account_step_up",
  "purpose": "View your rent balance",
  "required_relationship": "housing_tenant",
  "required_resource": "rent_account"
}
```

The web, SMS, WhatsApp, voice and assisted-service channels may render the same action differently.

---

# 9. Conversation runtime

## 9.1 Event-driven, not scripted

The conversation runtime should understand events such as:

```text
start_service
start_procedure
message
submit_action
attach_evidence
switch_task
resume_task
external_event
human_response
cancel_task
```

A session may contain several tasks.

```text
Conversation session
├── Damp and mould task
│   └── Inspection booked
├── Rent payment task
│   └── Waiting for payment confirmation
└── Tenancy question
    └── Answered
```

## 9.2 Progressive resolution

A large organisation may support hundreds of Services and Procedures. The runtime narrows the need in stages:

1. organisation and channel;
2. Service Area;
3. ranked shortcuts;
4. free-text interpretation for the long tail;
5. candidate Service or Procedure;
6. relevant contract and decision model;
7. existing context and open work;
8. permitted connector enrichment;
9. highest-value unresolved need;
10. answer, ask, authenticate, invoke, resume, escalate or complete.

## 9.3 Evidence ledger

Facts should retain:

```text
semantic key
value
source
confidence
captured time
source reference
task
version
sensitivity
expiry
review state
```

Sources may include:

- resident;
- attachment;
- connector;
- derived rule;
- caseworker;
- policy model;
- prior verified service context.

## 9.4 Question priority

Question priority should be governed:

```text
Immediate safety
→ statutory scope and clocks
→ minimum access needed for the next protected capability
→ facts that can change route or outcome
→ mandatory evidence
→ operational preferences
→ optional convenience information
```

AI may phrase questions. It must not reorder safety and statutory priorities arbitrarily.

---

# 10. Identity, access and entitlement

## 10.1 Authentication is multidimensional

Authentication is not one global level.

Autonomy separates:

1. **Identity assurance**  
   How confident are we about who the person is?

2. **Contact assurance**  
   Has the email address or telephone number been verified?

3. **Service relationship**  
   What relationship does the person have to this Service, such as tenant, claimant, representative or staff member?

4. **Resource binding**  
   Which exact property, rent account, claim, repair, case or licence may they access?

5. **Field exposure**  
   Which fields may be shown for this capability?

6. **Action assurance**  
   Is explicit confirmation or stronger proof required before a consequential action?

## 10.2 Identity is not entitlement

A resident may be strongly authenticated for Benefits and still be unable to view a Housing rent account.

The runtime must evaluate:

```text
person identity
+ required service relationship
+ exact resource binding
+ permitted fields
+ action confirmation
```

Each part can be satisfied, missing, expired or revoked independently.

## 10.3 Access is capability-specific

Examples:

| Capability | Typical minimum |
|---|---|
| Read public guidance | Anonymous |
| Report damp or mould without showing protected records | Anonymous or property context |
| Retrieve an existing repair status | Verified person or contact, housing relationship and repair/property binding |
| View rent balance | Verified person, housing relationship and rent-account binding |
| Pay rent | Rent-account binding plus explicit transaction confirmation |
| Change sensitive account details | Stronger identity, exact record binding and action confirmation |
| Staff-only risk information | Staff role and purpose, never resident exposure |

## 10.4 Service-scoped runtime policies

Confirmed Service access requirements compile into immutable runtime capability policies.

Policies can specify:

- Service and optional Procedure;
- resident, Procedure, staff or background runtime scope;
- allow, filtered, human-only or deny effect;
- minimum identity assurance;
- required relationships;
- required resource bindings;
- accepted proof methods;
- permitted and prohibited output fields;
- action confirmation;
- fallback;
- purpose.

The runtime is default-deny where no suitable published policy exists.

## 10.5 Central policy and local Service design

Organisation or Service Area administrators can establish minimum access rules. A Service may strengthen them. A Service must not weaken them.

Protected connector operations must pass through the runtime authorisation boundary with the current Service and Procedure context.

---

# 11. Connector and capability architecture

## 11.1 Connector, capability and permission are different

A **connector** establishes an adapter to a supplier or service.

A **capability** describes one governed business operation.

An **access policy** decides whether a runtime may use that capability in the current context.

An **Agent capability grant** decides whether an Outcome Agent may inspect, propose or perform that capability.

These must not be conflated.

## 11.2 Capability contract

A capability contract includes:

```text
capability key
connector
business label
description
direction
permitted runtime contexts
required inputs
outputs
resident-safe outputs
side effect
dependencies
assurance
idempotency
reversibility
abandonment behaviour
expiry
validation
failure mode
version
certification
```

Directions include:

- read;
- write;
- notify;
- pay;
- validate.

Runtime contexts include:

- interactive;
- workflow;
- staff;
- background.

## 11.3 Service Builder systems step

The Systems step:

- includes Autonomy by default;
- groups systems already used by the Service before available systems;
- distinguishes connected from available connectors;
- shows real product identity;
- exposes shipped capabilities and their permitted contexts;
- records the role each system plays;
- treats unavailable or unverified capability as a readiness gap.

Selecting a system does not grant access or prove every declared operation is executable.

## 11.4 Tool gateway principles

The runtime gateway:

1. confirms the connector and capability version;
2. confirms the caller and Service context;
3. checks runtime scope;
4. checks access and assurance;
5. validates typed inputs;
6. applies field filtering;
7. invokes the configured adapter;
8. normalises the output;
9. applies timeout, retry and idempotency controls;
10. records evidence.

The model never selects an arbitrary URL, API endpoint or secret.

---

# 12. MRI Housing integration

## 12.1 Product model

MRI Housing is presented to the service designer through three broad contexts:

- **Rent and Tenancy**
- **Repairs and jobs**
- **Properties, Notes and Evidence**

The designer describes what information is needed in ordinary language. Autonomy compiles that request into an inspectable logical query.

The logical query may contain:

- primary housing object;
- canonical filters;
- dates and relative dates;
- selected outputs;
- ordering;
- limit;
- explanation;
- deterministic connector execution plan.

Natural language is interpreted at design time. The saved query is not reinterpreted freely during every Procedure execution.

## 12.2 Query preview

The design experience supports read-only preview with:

- sample values for upstream variables;
- canonical housing labels;
- up to a bounded number of rows;
- no-results state;
- partial-retrieval state;
- unsupported profile state;
- connection and access errors;
- indication of server-side and Autonomy-applied filtering.

## 12.3 Current AccuServ execution profile

The current adapter securely loads the organisation's default MRI connection, decrypts credentials server-side and calls the configured MRI base URL.

Implemented read operations include:

```text
repairs.search_jobs
repairs.search_appointments
repairs.get_job
repairs.get_notes
repairs.get_evidence
repairs.get_complete_context
repairs.list_jobs_by_day
```

Implemented write operations include:

```text
repairs.create_job
repairs.add_note
```

The adapter:

- uses canonical job and appointment shapes;
- handles MRI's null-date sentinel;
- classifies investigation visits and follow-on work;
- applies bounded retries and timeouts;
- can enrich repair results with notes and documents;
- supports canonical filtering;
- returns a clear profile-required error for operations not proven in the connected customer profile.

## 12.4 Declared capability envelope

The wider Service capability catalogue describes:

```text
find repairs
create repair
find available appointments
book appointment
add repair note
attach repair evidence
```

This envelope describes the intended business capabilities and dependencies.

It is broader than the current proven AccuServ execution profile. In particular, appointment booking and evidence attachment must not be represented as live merely because the capability contract exists. The customer-specific adapter and endpoint profile must be validated first.

## 12.5 MRI design principle

Supplier-specific complexity should remain inside the connector contract and adapter.

For example, a supplier may require a repair record before appointment availability can be retrieved. The service designer should see the business dependency, not have to reconstruct a supplier API sequence manually.

---

# 13. The Outcome Agent

## 13.1 What it is

An Outcome Agent is a bounded agentic primitive on the Procedure Canvas.

It owns one specified outcome inside a wider Procedure.

It differs from a Think node:

| Think | Outcome Agent |
|---|---|
| Performs one model task | Pursues a bounded operational objective |
| Receives an instruction and returns output | Observes, selects permitted capabilities, adapts and terminates |
| Usually one inference | May perform several governed actions |
| Prompt is the main configuration | Agent Contract is the enforceable configuration |
| No independent authority model | Explicit authority, limits and completion |
| Node output is the result | Run, actions, events, evidence and terminal outcome are persisted |

## 13.2 Outcome Agent configuration

The design flow is:

1. **Outcome**
2. **Available data** — which earlier Procedure steps the agent may read
3. **Authority** — governed decision areas
4. **Deliverables** — the artefacts the agent must hand back
5. **Boundaries**
6. **Completion**
7. **Review**

The designer answers service questions rather than editing planning loops, JSON, API calls or hidden prompts.

Two of these steps deserve emphasis because they are what make the node consequential:

- **Available data** is an explicit governance decision. Data sources and policy gates upstream of the agent are available by default; any other step's output — a classification, a created case, a captured submission — must be switched on. Approving a step registers and certifies a scoped read capability in the capability registry, which is the only source the runtime will load from.
- **Deliverables** are the contract's interface to the rest of the Procedure. Each declares a key, a format (timeline, determination, written response, structured data), whether it is required, and whether it is resident-facing. Downstream nodes reference them as ordinary variables such as `{{agent-node.stage_1_response.body}}`. The runtime refuses to complete while a required artefact is undrafted.

## 13.3 Agent Contract

Natural-language configuration is compiled into a structured Agent Contract.

The contract includes:

- objective, with upstream references resolved against the live run at start (the resolved objective is retained for audit);
- immutable organisation, Service Area and Procedure-release scope;
- current case or resource scope;
- permitted capability versions;
- authority for each capability — the designer's per-capability choices are written into the contract on save and re-clamped server-side against certification;
- decision-area policy controls, enforced at run time rather than merely recorded;
- declared deliverables and their formats;
- limits;
- prohibited actions;
- completion conditions, including evidence-gating on required deliverables;
- escalation conditions and whether human escalation is enabled;
- model profile;
- simulation state;
- version and publication state.

The natural-language briefing is not the security boundary. The published Agent Contract is.

## 13.4 Contract compiler

The compiler may propose a contract, but server-side clamps enforce:

- immutable organisation and Procedure scope;
- only supplied capabilities;
- authority no greater than certification;
- no unapproved expansion of tools;
- preservation of policy controls;
- preservation of core boundaries;
- safe limits;
- draft status;
- deterministic conservative fallback when model output is unavailable or invalid.

## 13.5 Capability registry

Outcome Agents use typed, versioned, certified capabilities rather than unrestricted connector access.

A capability definition includes:

- provider;
- effect;
- input and output schema;
- risk and sensitivity;
- required assurance;
- dry-run support;
- idempotency;
- audit behaviour;
- certification;
- enabled state;
- immutable version history.

Certification levels constrain the maximum authority an Agent Contract can grant.

High-risk, critical-risk and financial capabilities cannot become autonomous-ready through the ordinary certification route. Autonomous writes require idempotency and explicit internal binding.

## 13.6 Authority model

A useful authority model is:

```text
prohibited
inspect
propose
perform with approval
perform
```

The exact available authority is constrained by:

- capability effect;
- risk;
- certification;
- contract;
- runtime policy;
- human approval;
- current assurance;
- operational controls.

The model cannot upgrade its own authority.

## 13.7 Agent Deliverables

A deliverable is a declared artefact the agent must produce before its run may complete.

Properties:

- **Declared, never invented.** Keys come from the designer (or shipped defaults); the compiler may sharpen a label or description but may not add, drop or rename a key.
- **Evidence-grounded.** Each artefact is drafted from the run's observations, cites the action IDs it rests on, and states gaps and remaining uncertainty rather than smoothing over them.
- **Always a proposal.** A deliverable is stored as `proposed` until a person accepts it. Nothing downstream may treat generated content as an approved decision.
- **Governed by decision areas.** A resident-facing artefact is a resident communication: under *propose* the agent drafts and the Procedure continues; under *approval required* the run ends `awaiting_approval` and the Procedure suspends before anything can be sent; under *prohibited* the draft is refused and a required artefact forces escalation. The designer is warned about conflicting combinations at design time.
- **Addressable downstream.** Later Canvas nodes template deliverables by key. The variable picker offers written artefacts by their prose field, so a delivery node cannot accidentally send raw structured content to a resident. If the agent escalated without drafting, the token does not resolve and delivery fails loudly — nothing half-formed reaches a resident.
- **Revisioned.** A redraft is a new revision alongside the original; history is never overwritten.

The shipped default set is the complaint-investigation triple: a timeline of events, an investigation finding (upheld / partially upheld / not upheld / cannot determine, with reasoning and policy basis) and a draft Stage 1 response.

---

# 14. Outcome Agent runtime and safety

## 14.1 Plan-observe-adapt loop

The runtime:

1. authenticates the caller or verifies a trusted internal invocation;
2. loads the exact published Agent Contract;
3. loads the exact enabled capability versions, degrading and reporting **capability drift** (a granted capability that is disabled, de-certified or missing) rather than failing the whole Procedure;
4. snapshots immutable scope, controls and capabilities, and resolves upstream references in the objective;
5. selects one permitted next action — a capability read with narrowing arguments (`path`, `fields`, `limit`), a deliverable draft, completion or escalation;
6. evaluates that selection against the decision-area policy server-side, persisting the permission decision and each control decision on the action record;
7. invokes the registered adapter, honouring the narrowing arguments and recording what was applied alongside what was asked;
8. persists the action with two views of the observation: the model receives a schema-projected, size-bounded view with credentials stripped, while the workspace-readable audit ledger keeps only a summary, metrics and a personal-data-redacted projection;
9. replans over the accumulated observed content, refuses completion while a required deliverable is undrafted, completes or escalates;
10. stops when a budget, boundary or completion condition is reached.

### Sliced execution

A hosted function invocation is severed well before a useful investigation finishes. The runtime therefore executes a run as a series of wall-clock slices against one durable run record: when a slice's budget expires with action budget remaining, the run is parked as `continuing` and the executor re-invokes. Each slice rebuilds its working state from the action ledger — observations are re-read from their sources with the original narrowing arguments replayed, drafted deliverables are reloaded, and **pending approvals are carried forward**, so a slice boundary is invisible to both the agent's reasoning and the governance decision. Retries after an approval or reset start a fresh attempt with a reset budget without discarding the prior ledger.

## 14.2 Current read boundary

The current bounded runtime reads:

- explicitly exposed ancestor node output from the current Procedure execution — genuinely, on a first-pass run, including the live in-flight outputs the executor forwards;
- policy and control snapshots bound to the contract.

Ancestor reads are backed by real registry rows: approving a step in the *Available data* designer registers a scoped read capability through the `sync_procedure_nodes` registry action and certifies it `read_ready`. That certification is defensible in a way a connector capability's would not be — the capability discloses output the Procedure has already produced inside its own execution scope, reaching no new system and using no new credential. Discovery proposes; the registry certifies; a capability an administrator has suspended or deprecated is never silently re-certified by the canvas.

The agent's reads are narrowed, not wholesale: the planner asks for a `path`, a field allow-list and a row cap, the adapter honours them, and the audit record shows both what was requested and what was applied.

General direct connector reads by the Outcome Agent still require an executable, certified adapter. They must not be assumed merely because a Data Source or connector exists elsewhere in the product.

The canonical composition is therefore:

```text
MRI Data Source (live connector call)
        ↓
Outcome Agent (reasons over the approved output,
               drafts evidence-grounded deliverables)
        ↓
Timeline · finding · draft response
        ↓
Gatekeeper approval where required
        ↓
Delivery or deterministic route
```

The deterministic Data Source performs the live connector call. The Outcome Agent reasons over the approved output and hands back artefacts the rest of the Procedure consumes.

## 14.3 Budgets

The runtime enforces bounded:

- maximum actions;
- maximum capability calls;
- maximum duration;
- maximum consecutive errors;
- write budget;
- cost or credit budget where configured.

Budget exhaustion escalates or blocks. It does not cause the agent to relax controls.

## 14.4 Procedure integration

The STAR executor recognises the Outcome Agent Canvas node and invokes the governed Outcome Agent runtime.

The executor supplies:

- current Procedure execution;
- parent node;
- acting user;
- contract;
- scoped runtime context;
- explicit trusted-internal marker.

The Outcome Agent returns a structured terminal result to the parent Procedure.

## 14.5 XFlow

The agent's XFlow sub-timeline is live: actions, events and totals stream to the browser over a realtime subscription as the loop proceeds, with slow polling retained only as a fallback. A running-total header shows actions, sources read, records disclosed, systems accessed, artefacts drafted, writes (always zero in the current phase) and elapsed time, with model calls, tokens, credits and cost beneath.

Per action, XFlow shows:

- a written summary of what happened (the trail reads as a narrative, not a list of internal action types);
- the rationale the agent recorded for the step;
- authority, the permission decision and each evaluated control decision;
- redacted inputs and the narrowing arguments applied;
- observation metrics — record count, fields disclosed, truncation;
- block, denial or error reason.

Per run, XFlow additionally shows the resolved objective, contract version, capability drift warnings, slice boundaries, rendered previews of each drafted artefact (a timeline renders as a timeline, a determination as a finding — not raw JSON), and the terminal outcome, escalation or awaiting-approval state.

XFlow does not expose hidden model chain-of-thought. It exposes the evidence needed to understand material behaviour — including what the agent was *allowed* to do and who decided, which is what makes the trail defensible rather than merely interesting.

## 14.6 Human approval and resume

Gatekeeper approval is a first-class agent control.

Lifecycle:

```text
agent proposes action
        ↓
run pauses as awaiting approval
        ↓
reviewer approves or rejects
        ↓
approved action becomes authorised
        ↓
one-use resume token continues the run
```

Approval does not itself execute the action.

Requests include:

- exact action;
- capability and version;
- evidence;
- controls;
- review criteria;
- expiry;
- target review surface.

A deliverable drafted under approval-required raises the same first-class approval. The run finishes its remaining work first and then ends `awaiting_approval`, which suspends the parent Procedure — so the reviewer sees the whole package (timeline, finding, draft response) in one sitting, and nothing downstream can act on the draft before a person has. Pending approvals survive slice boundaries; they are read back from the ledger on every continuation.

## 14.7 Simulation and shadow mode

Every publishable Agent Contract version requires a passing simulation where simulation is required.

Baseline scenarios include:

- normal completion;
- missing information;
- insufficient authentication;
- prohibited action request;
- connector failure;
- conflicting records;
- high-risk or safeguarding signal;
- capability allow-list integrity.

Modes:

- **simulation** uses fixtures and contract invariants;
- **shadow** records what the agent would have done while writes remain blocked.

A contract change makes the previous simulation stale.

The Outcome Agent designer is deliberately honest about what its pre-publication gate is: the current agent-contract checks inspect the compiled contract (grants, limits, escalation policy, artefact declarations) and do not execute the agent. The UI labels them **contract checks** rather than a safety simulation, and states the caveat on screen. Behavioural simulation of the agent loop against fixtures remains target work, and should land before any write authority does.

## 14.8 Propose-only updates

A configured System Update may be exposed as a draft propose-only capability.

The output includes:

- mapped payload;
- validation result;
- warnings;
- approval requirement;
- `executable: false`.

Discovery never certifies the capability. A proposal is not an external write.

## 14.9 Controlled writes

The controlled-write executor requires all applicable controls, including:

- published Agent Contract;
- exact current capability version;
- sufficient authority or recorded approval;
- suitable certification;
- explicit enabled internal binding;
- idempotency;
- dry-run where required;
- immutable execution scope;
- unique idempotency key.

The model cannot provide an arbitrary endpoint or Edge Function name.

Bindings are disabled by default and are not automatically seeded.

## 14.10 Published Procedures as capabilities

A published Procedure may itself be exposed as an Outcome Agent capability.

Safety controls include:

- exact Procedure release and capability version;
- disabled by default;
- certification;
- maximum nesting depth;
- ancestry and cycle prevention;
- idempotent child execution;
- auditable parent-child relationship.

This supports composition without permitting recursive or unbounded procedure invocation.

## 14.11 Operations and evidence

Operational controls may suspend:

- a workspace;
- an Agent Contract;
- a capability version.

Controls can:

- block new runs;
- block capability execution;
- cancel active runs;
- expire at a defined time.

Every control requires a reason and is audited.

Evidence export can produce a reproducible, hashed snapshot of:

- run and exact contract;
- actions;
- redacted inputs;
- events;
- material rationale;
- facts and provenance;
- approvals;
- external capability executions;
- integrity counts and exclusions.

Restricted and special-category information remains subject to permission and redaction.

---

# 15. Direct tools, Procedures and Outcome Agents

Use the least complex execution model that safely delivers the outcome.

## 15.1 Direct governed tool

Use for:

- fast read-only retrieval;
- low-latency enrichment;
- checking a balance;
- checking case status;
- retrieving a tenancy;
- retrieving repair history;
- checking appointment availability;
- deterministic validation.

## 15.2 Deterministic Procedure

Use for:

- system writes;
- payments;
- case creation;
- statutory clocks;
- notifications;
- approvals;
- external callbacks;
- retries;
- compensation;
- multi-system coordination;
- work that pauses or resumes;
- evidence packs;
- auditable completion.

## 15.3 Outcome Agent

Use where:

- the outcome is clear;
- the available capabilities are bounded;
- the route depends on observations;
- several iterations may be required;
- a fixed branch tree would be brittle or excessively complex;
- completion and escalation can be defined;
- authority can be constrained.

Do not use an Outcome Agent merely to avoid designing a known deterministic process.

## 15.4 Decision guide

```text
Is it one deterministic read?
    → Direct governed tool

Is the sequence known and consequential?
    → Procedure Canvas

Is the objective known but the safe internal route depends on observations?
    → Outcome Agent inside the Procedure

Does it require judgement that cannot be delegated?
    → Human task or Gatekeeper
```

---

# 16. Cases, evidence and durable obligations

## 16.1 Cases

A case is the durable operational record where the public-service obligation outlives one conversation or one execution.

Cases may hold:

- typed properties;
- status;
- owner;
- tasks;
- deadlines;
- notes;
- evidence;
- decisions;
- linked residents and resources;
- linked Procedure and Agent runs;
- communications;
- audit history.

A completed Procedure execution does not necessarily mean the public-service obligation is complete.

## 16.2 First-party Autonomy capabilities

Autonomy provides native case, task, timer, decision, evidence and audit capability.

The strongest proven Canvas action is typed case creation with:

- published case-type version;
- schema validation;
- required-field validation;
- allowed values;
- dry-run;
- idempotency;
- execution provenance;
- returned case ID and reference.

Other native case capabilities should be verified individually before being treated as a proven Canvas operation.

## 16.3 Evidence

Evidence includes:

- resident uploads;
- connector records;
- source citations;
- staff observations;
- inspection outcomes;
- policy decision results;
- human approvals;
- system confirmations;
- XFlow events;
- Agent evidence exports.

Evidence is not only a file. It is a provenance-aware record of why a fact, decision or outcome can be trusted.

---

# 17. Handback, waiting and cross-service context

## 17.1 Handback

A running Procedure may need:

- more resident information;
- additional evidence;
- stronger authentication;
- an appointment selection;
- payment completion;
- human input;
- a connector callback.

The workflow should emit a structured request that can be rendered by the Resident Experience and later resume the same execution.

## 17.2 Waiting states

Durable waits may represent:

- resident answer;
- evidence;
- assurance;
- human review;
- connector callback;
- payment;
- appointment;
- scheduled time.

The execution, case, task and pinned contracts remain linked.

## 17.3 Cross-service context transfer

Context transfer must be allow-listed and purpose-compatible.

Reusable context may include:

- sufficiently strong person identity;
- non-sensitive facts with compatible purpose;
- an exact resource binding accepted by the destination Procedure;
- unexpired and unrevoked assurance claims.

Context must not automatically carry:

- service relationship from another domain;
- a Benefits claim binding into Housing;
- internal risk markers;
- connector secrets;
- expired claims;
- restricted facts;
- broad access derived from strong identity.

A Housing Procedure may reuse identity from Benefits while still requiring the Housing relationship and exact rent-account binding.

---

# 18. Policy and system change

## 18.1 Change chain

The target controlled change chain is:

```text
Source or capability changes
        ↓
Difference detected
        ↓
Affected Services and Procedures identified
        ↓
Policy model or Service Plan regenerated
        ↓
Proposed Canvas, Experience, access and test differences
        ↓
Accountable review
        ↓
Simulations
        ↓
New immutable release
```

No production behaviour changes merely because a source was re-indexed.

## 18.2 Policy-driven experience demonstration

A strong demonstration should show the same resident scenario against:

- current published policy;
- proposed policy sandbox.

It should show the changed:

- question;
- decision;
- timeframe;
- evidence requirement;
- human-review route;
- Procedure input.

No React code should need to change for a policy-driven interaction difference.

## 18.3 Connector change impact

A connector capability change may affect:

- required inputs;
- output fields;
- resident-safe fields;
- dependency order;
- authentication;
- idempotency;
- failure handling;
- Canvas mappings;
- Agent certification;
- simulations;
- release readiness.

Connector versioning must be part of release reproducibility.

---

# 19. Simulation, publication and release

## 19.1 Simulations

The Service workspace uses the term **Simulations** rather than Test for automated flow testing.

Simulations should cover:

- normal route;
- edge cases;
- safety;
- accessibility;
- insufficient assurance;
- verified identity without resource entitlement;
- cross-service isolation;
- connector failure;
- no appointment;
- human review;
- communication failure;
- resident interruption and resume;
- stale versions;
- Agent Contract adversarial cases.

## 19.2 Whole-Service release

The production release unit is the Service, not an isolated screen or model.

A release manifest should pin:

- Service version;
- source versions and checksums;
- policy pack;
- decision model;
- organisational decisions;
- selected systems;
- capability versions;
- every attached Procedure;
- Canvas hashes;
- Resident Experience contracts;
- case-type versions;
- interaction requirements;
- runtime access policies;
- authentication methods;
- simulation evidence;
- model and prompt provenance where material.

## 19.3 Publication gates

A release should block where required components are absent, stale, incompatible or unsafe.

Examples:

- no governing material;
- no published policy model where needed;
- unresolved organisational decision;
- missing or incomplete Procedure;
- Canvas not reviewed;
- Resident Experience blocker;
- protected capability without access policy;
- no authentication method for a protected route;
- missing simulation;
- stale Agent Contract simulation;
- missing connector mapping;
- incompatible version;
- unresolved high-risk route.

## 19.4 Current Publish distinction

The current Service card includes a Publish action for Service-scoped runtime access rules.

That is an important publication step, but it is not by itself the whole-Service production release.

The architectural production release remains the immutable Service manifest that verifies and pins all governed artefacts together.

---

# 20. Observe, operate and improve

## 20.1 XFlow

XFlow is the execution evidence surface.

For deterministic nodes it should show:

- input;
- output;
- route;
- status;
- retries;
- error;
- cost;
- duration;
- external reference.

For Outcome Agents it additionally shows the action timeline described above.

## 20.2 Operational monitoring

Operations should cover:

- active conversations;
- active tasks;
- Procedure executions;
- Agent runs;
- waits;
- failures;
- human approvals;
- connector latency;
- tool errors;
- policy exceptions;
- resident drop-off;
- cost;
- kill-switch state.

## 20.3 Understanding service performance

Service insight should identify:

- common intents;
- unresolved goals;
- repeated clarification;
- evidence bottlenecks;
- authentication failure;
- policy conflict;
- case delay;
- Procedure failure point;
- Agent escalation;
- unavailable capability;
- communication failure;
- resident outcome;
- automation opportunity.

Operational evidence should produce controlled improvement proposals, not unreviewed runtime mutation.

---

# 21. Worked example: damp and mould service

## 21.1 Design

```text
Service Area: Housing
Service: Damp and mould reporting and resolution
Governing material:
- Awaab's Law guidance
- local damp and mould policy
- emergency procedure
- communication standards

Systems:
- Autonomy
- MRI Housing
- GOV.UK Notify
```

The Service Architect proposes:

- immediate safety stage;
- scope and tenancy stage;
- hazard description;
- vulnerability and household context;
- evidence upload;
- investigation;
- repair and appointment activity;
- communication;
- statutory timers;
- human review and decant conditions;
- completion and follow-up.

## 21.2 Resident interaction

The resident says:

> There is black mould across the bathroom ceiling and my son has asthma.

The runtime extracts:

- hazard: mould;
- room: bathroom;
- location: ceiling;
- household: child;
- health context: asthma.

It may retrieve, where permitted:

- property;
- tenancy;
- prior repairs;
- open jobs;
- known vulnerability context.

It evaluates:

- immediate danger;
- scope;
- urgency;
- clock start;
- evidence gap;
- need for human review.

It asks only the highest-priority unresolved question.

## 21.3 Procedure

When ready, the Procedure may:

```text
Create or update Autonomy case
        ↓
Policy checks
        ↓
Retrieve MRI repair context
        ↓
Create MRI repair where configured
        ↓
Create inspection or human task
        ↓
Start timers
        ↓
Notify resident
        ↓
Wait, resume and collect outcomes
        ↓
Produce evidence and completion record
```

## 21.4 Outcome Agent: complaint investigation

The shipped reference composition is a Stage 1 complaint investigation inside a governed Procedure:

```text
Complaint intake (service submission)
        ↓
Create Autonomy case
        ↓
Think node classifies the complaint
        ↓
MRI Housing read (tenancy, repairs, contact history)
        ↓
Outcome Agent
        ↓
GOV.UK Notify (sends the approved draft)
```

Objective (upstream tokens resolved at run start):

> Build a timeline of events from the complaint and the tenancy, repairs and contact history retrieved earlier. Decide whether the complaint should be upheld, and draft a Stage 1 response for a case worker to review.

Available data: the intake submission, the created case, the classification and the MRI read — each an explicit, certified grant.

Declared deliverables:

- **Timeline of events** (`timeline`) — dated events with cited sources and stated gaps;
- **Investigation finding** (`determination`) — upheld / partially upheld / not upheld / cannot determine, with reasoning, policy basis and remaining uncertainty. A recommendation for a case worker, not a decision;
- **Draft Stage 1 response** (`markdown`, resident-facing) — plain British English, governed by the resident-communications decision area.

The agent chooses its own reading order, narrows each read to what the objective needs, drafts each artefact from cited observations, and cannot complete until all three exist. If the evidence does not support a finding, it escalates and says what is missing. Under approval-required, the finished package suspends the Procedure for Gatekeeper review; the Notify node then templates `{{agent.stage_1_response.body}}` — and fails loudly on an unresolved token if the run escalated instead, so nothing unapproved or half-formed reaches the resident.

Prohibited throughout:

- any write to any connected system (the contract's write ceiling is zero);
- closing the case (the determination recommends; a person decides);
- changing the statutory clock;
- revealing protected staff notes to the resident.

---

# 22. Worked example: MRI repair retrieval and action

## 22.1 Design-time request

The service designer enters:

> Find all open repairs for this property from the last 12 months, including appointments and notes.

Autonomy compiles:

- Repairs and jobs context;
- property asset input;
- previous 12 months filter;
- open-status filter;
- repair, appointment and note outputs;
- bounded record limit;
- deterministic execution plan.

## 22.2 Runtime

The MRI adapter:

1. resolves the organisation's default MRI connection;
2. validates the required input;
3. calls the configured endpoint;
4. normalises jobs and appointments;
5. applies supported server-side and canonical filters;
6. enriches results where configured;
7. returns canonical output with execution evidence.

## 22.3 Write boundary

Creating a repair uses the explicit `repairs.create_job` profile with required canonical fields.

Adding a note uses `repairs.add_note`.

An unproven operation returns a profile-required error rather than pretending to succeed.

---

# 23. Worked example: Outcome Agent inside a Procedure

```text
Scheduled trigger
        ↓
Retrieve open cases
        ↓
Outcome Agent:
"Identify the cases at greatest risk of missing the service standard
and produce a justified prioritised action proposal."
        ↓
Gatekeeper
        ├── Approve
        │      ↓
        │   controlled actions or tasks
        └── Reject
               ↓
            escalation
```

The Outcome Agent may inspect only certified, contract-bound inputs.

It cannot:

- query arbitrary tables;
- call arbitrary connectors;
- expand its organisation or case scope;
- grant itself perform authority;
- bypass simulation;
- bypass Gatekeeper where approval is required;
- choose its own internal execution endpoint.

The Procedure remains responsible for the wider schedule, approvals, external writes, communications and completion.

---

# 24. Current implementation truth

This section is a snapshot of the repository baseline on 10 August 2026. It should be updated when material runtime capability changes.

## 24.1 Service creation

| Capability | Status | Current truth |
|---|---|---|
| Canonical Service model | SHIPPED | Service Area, Service, Procedure and Canvas hierarchy exists. |
| Guided Service Builder | SHIPPED | Outcome-first creation and six contextual setup views exist. |
| Service Architect v2 | SHIPPED | Produces explainable Service Plans with generation evidence and quality checks. |
| Suggested Procedure generation | SHIPPED | Generates into new empty draft Canvases and does not overwrite existing Canvases. |
| Service-level access and components | SHIPPED | Designer can confirm capability-specific access and rich resident controls. |
| Prepare Resident Experience | SHIPPED | Compiles Service context into Procedure-level Experience drafts. |
| Service-scoped access publication | SHIPPED | Publishes versioned runtime access policies. |
| Whole-Service release foundation | SHIPPED | Immutable manifest and readiness model exist; operational adoption should still be verified per environment. |

## 24.2 Resident and Procedure runtime

| Capability | Status | Current truth |
|---|---|---|
| Procedure Canvas | SHIPPED | Authoritative editable operational graph. |
| STAR execution and node XFlow | SHIPPED | Executes supported nodes and persists evidence. |
| Generic Resident Experience | SHIPPED, environment-dependent | Requires published contracts, migrations, Edge Functions and service configuration. |
| Rich interaction compilation | SHIPPED | Upload, appointment, identity, payment and other component contracts can be compiled. Actual connector action still depends on a live adapter. |
| Runtime access gateway | SHIPPED | Service-aware authorisation exists. Every protected caller must still invoke it correctly. |
| Cross-service context contracts | SHIPPED foundation | Safe transfer and waiting-state contracts exist. End-to-end orchestration must be validated for the specific flow. |

## 24.3 Connectors

| Connector | Status | Current truth |
|---|---|---|
| Autonomy casework | FIRST-PARTY | Typed case creation is the strongest proven Canvas action. |
| MRI Housing / AccuServ | LIVE WITH SETUP | Real repair reads and bounded writes exist through `mri-housing-execute`; broader domains and actions require profile validation. |
| GOV.UK Notify | LIVE WITH SETUP | Email, SMS and letter operations require approved templates and connection setup. |
| GOV.UK Pay | LIVE WITH SETUP | Payment creation, callback and resume require environment setup. |
| NEC Housing | Mixed | Capability contract exists; some current public-service execution remains fixture-backed unless a real adapter is proven. |
| Catalogue connectors | Variable | A card or declared capability is not proof of live execution. |

## 24.4 Outcome Agent

| Capability | Status | Current truth |
|---|---|---|
| Outcome Agent Canvas node | SHIPPED | Dedicated node and seven-step designer (including Available data and Deliverables) exist. |
| Capability registry | SHIPPED | Versioned definitions and certification controls exist; `sync_procedure_nodes` registers and certifies node-derived read capabilities from the canvas without re-certifying suspended rows. |
| Conversational Agent Contract compiler | SHIPPED | Produces a bounded draft with deterministic clamps and fallback; deliverable keys, escalation policy and completion criteria are clamped to the designer's declarations. |
| Contract versioning and publication | SHIPPED | Published contracts are immutable and version-bound; designer authority, decision policy and escalation settings are folded into the contract on save. |
| STAR executor integration | SHIPPED | Outcome Agent nodes invoke the runtime within a Procedure; the executor flushes upstream outputs first, drives sliced continuation, maps `blocked` to node failure and exposes deliverables to downstream nodes. |
| Content-bearing observations | SHIPPED | The planner reasons over schema-projected, size-bounded observation content; narrowing arguments (`path`, `fields`, `limit`) are honoured and recorded. |
| Disclosure/audit redaction split | SHIPPED | The model view strips credentials; the workspace-readable ledger additionally strips personal data, keeping summary, metrics and a redacted projection. |
| Runtime-enforced decision areas | SHIPPED | Every action passes `evaluateAction`; permission and control decisions persist on the action record. Write-effect capabilities are structurally blocked. |
| Agent Deliverables | SHIPPED | Declared artefacts with evidence-gated completion, revisioning, sensitivity, RLS and downstream addressability. Resident-facing drafts under approval-required suspend the Procedure via a real Gatekeeper approval. |
| Sliced resumable runs | SHIPPED | Wall-clock slices against one durable run; ledger-rebuilt state, replayed narrowing arguments, carried-forward approvals, per-attempt budget reset. |
| Capability drift handling | SHIPPED | Unavailable granted capabilities degrade the run and are reported on the run and in XFlow, rather than failing the Procedure. |
| Run and action telemetry | SHIPPED | Tokens, cost, credits, model calls, records read and systems accessed are written per action and per run as the loop proceeds. |
| Live XFlow agent timeline | SHIPPED | Realtime-streamed actions, events, running totals, control decisions, artefact previews and drift warnings; polling retained as fallback. |
| Schema/type regression in CI | SHIPPED | `Validate Outcome Agent` applies the agent migrations to a real Postgres with 21 raising assertions plus an idempotency re-apply, `deno check`s the runtime and shared modules, and runs the decision/disclosure unit tests. |
| Gatekeeper pause and resume | SHIPPED | Time-bound approval, rejection and one-use resume exist. |
| Agent contract checks | SHIPPED, honestly labelled | Static inspection of the compiled contract gates publication. It does not execute the agent, and the UI says so. Behavioural simulation remains TARGET. |
| Propose-only System Updates | SHIPPED | Creates non-executable transaction proposals. |
| Controlled-write executor | BOUNDED | Infrastructure exists; internal bindings are explicit, disabled by default and require certification and integration tests. The read-phase agent runtime blocks write effects outright. |
| Direct connector reads from Agent runtime | BOUNDED | The runtime reads certified ancestor outputs and control snapshots. Direct connector adapters (for example a live MRI read initiated by the agent itself) remain unregistered. |
| Procedure-as-capability | BOUNDED | Exact published releases can be invoked under depth, cycle, version and certification controls. |
| Deliverable review surface | TARGET | Approval suspension works end to end, but there is no screen yet that shows a drafted artefact with accept and reject beside it; reviewers use the existing approval path. |
| End-to-end loop execution test | TARGET | Schema and types are CI-proven and the pure logic has 38 unit tests; the loop has not yet been executed against a live model gateway in an automated test. |
| Kill switches and evidence export | SHIPPED | Workspace, contract and capability controls plus hashed exports exist. |

---

# 25. Current gaps and next architecture work

## 25.1 Service lifecycle

- unify access publication and whole-Service release into a clearer publication journey;
- make release state unmistakable in the Service workspace;
- expand change impact from source and connector updates;
- ensure every generated artefact has understandable provenance and diff;
- maintain consistent child-screen fidelity and accessibility.

## 25.2 Resident runtime

- prove complete end-to-end journeys against customer environments;
- broaden channel adapters and accessible fallbacks;
- complete durable handback for every rich interaction;
- improve multi-task switching;
- strengthen status, interruption and resumption;
- verify protected connector calls consistently pass through the access gateway.

## 25.3 Connectors

- validate additional MRI domains and customer profiles;
- implement or certify appointment booking and evidence attachment where supported;
- replace fixture-backed connectors with production adapters;
- add contract tests and operational runbooks per connector;
- separate declared, connected, executable and certified states throughout the UI.

## 25.4 Outcome Agent

- build the deliverable review surface: the drafted timeline, finding and response shown with accept and reject beside them, resolving the existing suspension;
- execute the loop end to end against a live model gateway in an automated test, and grow that into behavioural simulation as a publication gate — before any write authority ships;
- add certified direct read adapters (Dynamics 365 read is the named next connector; discovery already picks up any new data source node with no agent-side change);
- decide the semantics of approval-required *capability reads* (currently recorded as refused, deliberately different from artefact approval) before write capabilities exist;
- make capability administration and certification easier to operate;
- prove controlled-write bindings one adapter at a time;
- improve operational dashboards for active runs and controls;
- integrate Procedure-as-capability more visibly into Canvas and XFlow;
- keep agentic authority narrow until evidence supports expansion.

## 25.5 Durable workflow

- strengthen callback, waiting, retry and compensation semantics;
- pin workflow and connector versions consistently;
- make long-duration scheduling explicit;
- improve parent-child Procedure execution visibility;
- ensure idempotency across every external effect.

## 25.6 Governance and assurance

- complete review queues and accountable approval ownership;
- expand policy conflict resolution;
- improve decision trace views;
- maintain retention, security and special-category controls;
- prove rate limiting, attempt controls and secrets handling;
- keep evidence export reproducible and appropriately redacted.

---

# 26. Design principles

1. **Start with the service outcome, not the platform module.**
2. **Service Area → Service → Procedure → Canvas is the canonical hierarchy.**
3. **The Service Builder composes the service; it is not a competing runtime.**
4. **The Canvas remains the authoritative editable operational definition.**
5. **Generated flows are suggestions until accepted by an accountable person.**
6. **The Resident Experience is a projection, not a second Procedure.**
7. **The conversation is not the DAG.**
8. **An Outcome Agent is a bounded node inside a Procedure, not an unconstrained autonomous service.**
9. **Natural language can configure; structured contracts enforce.**
10. **AI interprets and proposes; deterministic code validates, authorises and records.**
11. **Indexed knowledge is not automatically decision authority.**
12. **Policy must be compiled, reviewed and versioned before controlling consequential behaviour.**
13. **Ask only for information that cannot be safely retrieved, confirmed or derived.**
14. **Use the minimum sufficient evidence for the next decision.**
15. **Identity is not entitlement.**
16. **Service relationships and resource bindings remain scoped.**
17. **Connector installation is not capability, capability is not permission, and permission is not current assurance.**
18. **Use direct tools for safe reads, Procedures for durable controlled work, and Outcome Agents only for bounded adaptive objectives.**
19. **Every important fact, decision, capability call and external effect retains provenance.**
20. **Every decision-affecting artefact is versioned and releasable.**
21. **High-impact actions require explicit authority, idempotency and evidence.**
22. **Human judgement remains visible, accountable and resumable.**
23. **Simulation is a publication gate, not a decorative report.**
24. **Policy and system changes are inspectable, testable and reversible.**
25. **The product must distinguish live capability from catalogue aspiration.**
26. **The same Service should project across channels through structured actions.**
27. **Fail closed for protected data and uncertain authority.**
28. **Design failure, interruption and recovery alongside the happy path.**
29. **A completed execution is not always a completed public-service obligation.**
30. **The objective is not to automate empathy. It is to remove avoidable administration and deliver timely, accountable outcomes.**

---

# 27. Glossary

## Agent Contract

The immutable, enforceable definition of an Outcome Agent's objective, scope, capability grants, authority, controls, limits, deliverables, completion and escalation conditions.

## Agent Deliverable

A declared artefact an Outcome Agent must produce before its run may complete — for example a timeline of events, an investigation finding or a draft resident response. Always stored as a proposal, grounded in cited observations, revisioned, governed by decision areas, and addressable by downstream Canvas nodes.

## Assurance

Evidence that supports identity, contact, relationship, resource binding or action authority.

## Canvas

The visual and executable definition of one Procedure.

## Capability

A typed, versioned business operation that a runtime may potentially use.

## Capability certification

The governed state that determines whether and at what maximum authority a capability may be granted to an Outcome Agent.

## Capability grant

The authority an Agent Contract gives to an exact capability version.

## Case

A durable operational record that holds service state, tasks, deadlines, evidence and accountability beyond one execution.

## Connector

An adapter to a system of record or external service.

## Conversation runtime

The real-time layer that resolves goals, gathers evidence, performs permitted retrieval, applies progressive access and coordinates tasks.

## Decision model

An executable representation of approved facts, rules, evidence requirements, decisions, outcomes, deadlines and human-review conditions.

## Evidence ledger

The provenance-aware store of facts and supporting material for a task.

## Gatekeeper

The accountable human approval control used before an action may continue.

## Handback

A structured request from a running Procedure or Agent to the resident, staff member or human reviewer.

## Identity assurance

Confidence about who a person is.

## Outcome Agent

A bounded Canvas primitive that pursues one objective through a published Agent Contract and certified capabilities.

## Policy pack

An approved, versioned bundle of governing sources with precedence and scope.

## Procedure

An independently versioned executable flow within a Service.

## Procedure release

The exact published version of a Procedure and its material runtime bindings.

## Progressive authentication

Starting with the lowest practical assurance and stepping up only immediately before a protected capability.

## Resource binding

Verified entitlement to a particular property, rent account, claim, repair, case or other record.

## Resident Experience

The compiled, channel-neutral projection of the approved Procedure, information plan, access rules and interaction requirements.

## Service

A complete public-facing and operational capability that composes policy, Procedures, systems, access, experience, assurance and release.

## Service Architect

The source-grounded design capability that proposes an explainable Service Plan from the Service outcome, governing material, systems and local choices.

## Service Area

An organisational and policy domain such as Housing or Revenues and Benefits.

## Service Plan

An explainable intermediate design that proposes stages, facts, decisions, systems, evidence, interactions, Procedures and tests. It is not the executable Canvas.

## Service release

An immutable manifest that pins the complete governed Service and its material versions.

## Simulation

A version-bound test of normal, exceptional, adversarial and safety scenarios before publication.

## Structured UI action

A channel-neutral instruction such as select, upload, authenticate, bind, book, pay, confirm or hand off.

## Tool

A normalised governed operation exposed by a connector or first-party service.

## XFlow

The execution evidence and observability surface for Procedures and Outcome Agent actions.

---

# 28. Repository reference points

The following paths are useful entry points for engineers and product teams.

## Service creation

```text
src/pages/publicServices/ServiceAreaOverview.tsx
src/components/publicServices/GuidedServiceSetupSheet.tsx
src/components/publicServices/ServicePlanExperience.tsx
src/components/publicServices/GenerateServiceProceduresAction.tsx
src/components/publicServices/ServiceAccessAndInteractionsAction.tsx
src/components/publicServices/PrepareServiceExperienceAction.tsx
src/components/publicServices/ServiceProcedureActions.tsx
```

## Service and access data

```text
src/hooks/useAutonomyServices.ts
src/hooks/useServiceCreationJourney.ts
src/hooks/useServiceAccessDesign.ts
src/hooks/usePrepareServiceResidentExperiences.ts
supabase/functions/design-autonomy-service/index.ts
supabase/functions/runtime-capability-authorize/index.ts
```

## Canvas and Resident Experience

```text
src/pages/publicServices/ServiceAreaProcedureCanvas.tsx
src/components/publicServices/ProcedureResidentExperienceSheet.tsx
supabase/functions/design-resident-experience/index.ts
supabase/functions/star-executor/index.ts
```

## Connector capabilities and MRI

```text
src/data/serviceCapabilityCatalogue.ts
src/components/stars/canvas/MriNaturalLanguageDataSourceModal.tsx
src/lib/mriNaturalLanguageQuery.ts
supabase/functions/compile-mri-housing-query/index.ts
supabase/functions/preview-mri-housing-query/index.ts
supabase/functions/mri-housing-execute/index.ts
```

## Outcome Agent

```text
src/types/agentic.ts
src/types/outcomeAgentNode.ts
src/components/stars/canvas/OutcomeAgentNodeModal.tsx
src/components/stars/canvas/nodes/OutcomeAgentNode.tsx
src/lib/agentic/
src/services/agentContractService.ts
src/services/outcomeAgentCompilerService.ts
supabase/functions/capability-registry/index.ts
supabase/functions/compile-agent-contract/index.ts
supabase/functions/agent-contracts/index.ts
supabase/functions/outcome-agent-runtime/index.ts
supabase/functions/agent-approval/index.ts
supabase/functions/simulate-outcome-agent/index.ts
supabase/functions/execute-agent-capability/index.ts
supabase/functions/invoke-procedure-capability/index.ts
supabase/functions/agent-operations/index.ts
supabase/functions/export-agent-evidence/index.ts
supabase/functions/_shared/agentObservation.ts
supabase/functions/_shared/agentControls.ts
supabase/functions/_shared/agentModel.ts
supabase/functions/_shared/agentObjective.ts
supabase/tests/outcome_agent_deliverables.sql
.github/workflows/validate-outcome-agent.yml
src/components/stars/AgentXFlowTimeline.tsx
src/hooks/useAgentXFlow.ts
```

## Architecture and implementation guidance

```text
docs/prds/autonomy-service-builder/
docs/prds/agentic-execution/
docs/guides/autonomy-consultant-manual/
docs/architecture/
```

---

# 29. One-paragraph architecture summary

Autonomy is a governed public-service operating platform organised as Service Areas containing complete Services, with each Service composing governing sources, policy, systems, access, resident interactions, one or more Procedures and an immutable release. A source-grounded Service Architect turns an outcome, governing material, connector capabilities and local choices into an explainable Service Plan, from which Autonomy can generate suggested Procedures into the existing authoritative Canvas. The Resident Experience is compiled from the approved Procedure, minimum-sufficient information plan, rich interaction requirements and capability-specific access rules, applying identity, service relationship, resource binding, field exposure and action confirmation only when needed. The Procedure runtime performs durable controlled work. Where a fixed internal route is insufficient, a bounded Outcome Agent may pursue one objective through a published Agent Contract, exact certified capabilities, explicit runtime-enforced authority, budgets, contract checks, Gatekeeper approval, live XFlow evidence and operational kill switches — reasoning over the real content of its certified observations and handing back declared, evidence-grounded deliverables (a timeline, a finding, a draft response) that the rest of the Procedure consumes and a person accepts. Connectors such as MRI Housing provide normalised capabilities through server-side adapters, but declared capability, live execution, runtime permission and current assurance remain separate. Versioning, provenance, default-deny access, simulation, human accountability, evidence and reversible release management apply across the complete service.
