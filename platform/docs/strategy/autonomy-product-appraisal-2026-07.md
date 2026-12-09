# Autonomy product appraisal

## Where the platform is now, the obvious gaps, and the route to a public-sector-native Fin

**Date:** 27 July 2026  
**Status:** Product and architecture appraisal for review  
**Repository baseline:** `main` at `e6fb645706a31a1c18ac93f1892b85093f536177`  
**Scope:** Made Tech Autonomy, with a short-term focus on a compelling Housing Hazards journey and a long-term ambition to become the public-sector equivalent of Intercom Fin, OpenAI Presence and Sierra Agent Studio.

---

## 1. Executive judgement

Autonomy has progressed far enough that the correct next move is **not to add more product surface area**. It is to make the platform coherent, truthful and demonstrably valuable.

The build is no longer merely a high-fidelity prototype. Important parts of the intended architecture now exist as real, persisted capabilities:

- governed knowledge sources, policy packs and executable decision models;
- versioned procedures and resident invocation contracts;
- a contract-driven resident runtime;
- actual procedure execution through the STAR executor;
- real node-level XFlow progression;
- generic, durable case management separated from executions;
- configurable case types and first-party Autonomy case actions;
- human review tasks that can resume an execution;
- policy and workflow versions pinned to an execution.

However, the product still **presents itself as more complete than its operational truth**. Overview, Outcomes, Assurance, Releases, ROI and parts of the Command Centre continue to use deterministic registries or local actions. The result is a platform with a credible core runtime surrounded by several screens that describe the future product rather than report what the current product has actually done.

That mismatch is now the principal product risk.

The next phase should therefore be a **coherence phase**, with five priorities:

1. **Make one Housing Hazards journey work end to end every time.** A resident should report a hazard, receive a genuine case reference, and create a durable Housing Hazards case linked to a real execution and visible in XFlow and casework.
2. **Replace the service Overview with real operational telemetry.** It can be visually less exciting at first. Truth is now more valuable than theatre.
3. **Establish a real outcome and benefit ledger.** Do not display savings that cannot be traced to volumes, baselines and observed outcomes.
4. **Wire the test, assurance and release loop.** Autonomy already has the concepts and screens; it needs executable evaluations, immutable release bundles and controlled promotion.
5. **Build the improvement flywheel.** Production evidence should identify knowledge gaps, failed outcomes, policy exceptions and procedure friction, then produce reviewable proposals rather than silently changing behaviour.

The long-term target should not literally be “Fin for the public sector”. A stronger formulation is:

> **Autonomy should combine Fin’s operational simplicity, Sierra’s authoring and improvement tooling, and Presence’s trust-led deployment model, while retaining public-sector-native policy governance, statutory decisioning, durable casework, civic ontology and audit reconstruction.**

That is a more defensible and differentiated proposition than copying a customer-service AI agent.

---

## 2. What Autonomy is becoming

The architectural handoff defines Autonomy as a governed public-service runtime rather than a collection of hardcoded chatbots or workflow diagrams. That remains the right thesis.

Autonomy has three distinct but connected responsibilities:

1. **Describe how an organisation delivers services**
   - organisation and service-area hierarchy;
   - shared domain packs and local tenant overlays;
   - knowledge, policy, guidance, ontology and escalation configuration.

2. **Deliver a service safely**
   - recognise the citizen’s goal;
   - progressively gather the minimum sufficient facts and evidence;
   - verify identity and assurance where required;
   - invoke a versioned procedure;
   - read and write through approved connectors;
   - create or update a durable case;
   - pause for human judgement;
   - communicate the outcome and maintain a statutory evidence trail.

3. **Operate and improve the service**
   - observe conversations, executions, cases and outcomes;
   - evaluate quality, policy conformance and safety;
   - manage versions, releases and rollback;
   - identify opportunities for improvement;
   - quantify operational, resident and financial value.

The first two responsibilities are now partially real. The third is still predominantly represented by product concepts and deterministic demo data.

### Recommended product definition

> **Made Tech Autonomy is a governed service operating system that turns approved public-service knowledge, policy and procedures into safe citizen experiences, durable operational work and measurable outcomes.**

This is preferable to describing it as an agent builder. The agent and procedure canvas is a means of configuring service delivery, not the product’s ultimate value.

---

## 3. Method and confidence

This appraisal uses four evidence types:

1. **Current repository implementation**, reviewed on `main` at the commit above.
2. **Recent merged pull requests**, particularly the policy runtime, resident runtime, case-management, XFlow and responsive-work programmes.
3. **The supplied architecture handoff, user guide and APS Blueprint.** These remain valuable as intended architecture and product framing, but some current-state statements in the user guide have been overtaken by recent implementation.
4. **Official product material** from Intercom, OpenAI and Sierra, reviewed on 27 July 2026.

The maturity assessments use this scale:

| Level | Meaning |
|---|---|
| 0 | Idea only |
| 1 | Designed or convincingly mocked |
| 2 | Partial implementation, fixture-backed or not yet coherent end to end |
| 3 | Functional vertical slice using persisted runtime data |
| 4 | Production-ready for a bounded customer deployment |
| 5 | Repeatable, scalable platform capability across tenants and use cases |

Where a competitor’s public material does not show a capability, this appraisal says it is **not evident in the reviewed public material**. It does not assume the capability is absent from private deployments.

---

## 4. Current-state appraisal

### 4.1 Summary maturity map

| Capability | Maturity | Current judgement |
|---|---:|---|
| Organisation and service hierarchy | 3 | Coherent service-area model and navigation exist; domain-pack and tenant-overlay ideas are stronger than their current operational implementation. |
| Knowledge ingestion and source governance | 3 | Upload, extraction, classification, webpage import, website sync, impact and sandbox foundations exist. The governance model is unusually strong. |
| Policy packs and executable decision models | 3 | Human-approved controls compile deterministically; models can be published and pinned to executions. This is a genuine differentiator. |
| Procedure authoring | 3 | Persisted procedure canvases, public-service nodes, connector capability mapping and manual Run now exist. Authoring remains more technical and less guided than leading competitors. |
| Procedure execution and XFlow | 3 | Real STAR execution and node progression exist; XFlow is one of the strongest implemented areas. Replay, operational analytics and debugging workflows remain incomplete. |
| Resident experience | 3 | The live runtime is contract-driven, can gather facts, verify preview assurance, review input, invoke a procedure and return a real linked case. The polished showcase and live runtime still need to converge fully. |
| Generic case management | 3 | Durable cases, case types, tasks, notes, deadlines, evidence and linked executions exist. Case-type persistence recovery remains an open draft PR and is a short-term blocker. |
| Human-in-the-loop operation | 3 | Gatekeeper tasks and audited rationale can resume execution. The estate-wide attention model and staffing operations are less mature. |
| Connectors and system actions | 2 | Strong canonical connector model and first-party Autonomy Cases action. Many third-party integrations remain fixture-backed, configured only, or not proven against live customer systems. |
| Identity and assurance | 2 | Assurance levels and structured identity actions exist; production identity providers, attempt controls and operational assurance evidence are not complete. |
| Test and evaluation | 1 | Strong concepts and screens, but Assurance and most Test surfaces still render stored results or toasts rather than executable evaluations. |
| Version and release control | 1 | Important runtime artefacts are versioned and pinned, but the Release Manager remains a client-only representation rather than the authoritative deployment control plane. |
| Overview and operational telemetry | 1 | The service Overview still imports deterministic registry data despite real executions, cases and tasks now existing elsewhere. |
| Outcomes and ROI | 1 | Outcomes and savings are illustrative. There is no governed outcome ledger joining service results, costs, baselines and evidence. |
| Continuous improvement | 1 | The intended Operator/Monitor loop is well designed, but recommendations are currently static or local and are not generated from production evidence. |
| Omnichannel citizen delivery | 2 | Web conversation is the strongest real path. SMS, WhatsApp, email and voice are represented architecturally or in deployment configuration, not yet one proven channel-neutral runtime. |
| Platform operations and assurance | 2 | RLS, tenancy, audit concepts and deployment workflows exist, but environment drift and migration recovery work show that operability needs to become a first-class product discipline. |

### 4.2 The most important change since the user guide

The supplied user guide accurately described a point at which all operational data was mocked. That is no longer completely true.

The repository now contains real paths for:

- loading and executing persisted procedures;
- invoking the STAR executor from a resident session;
- creating a durable case through the Autonomy Cases connector;
- returning the case reference only after a linked case exists;
- polling real cases and case tasks;
- completing human review and resuming execution;
- loading immutable canvas snapshots and real node executions in XFlow.

At the same time, the following still import from `@/data/autonomy` or deterministic registries:

- `ServiceAreaOverview.tsx`;
- `OutcomesDashboard.tsx`;
- `AssuranceLab.tsx`;
- `ReleaseManager.tsx`;
- much of the Command Centre and legacy Analyze/Monitor presentation.

The product has therefore entered a **mixed-truth state**:

- some screens are authoritative operational surfaces;
- some are realistic prototypes;
- some actions are real;
- some actions only display a toast;
- some integrations use canonical contracts but fixture execution;
- some financial values are explicitly hardcoded showcase figures.

This is acceptable during rapid exploration, but it must now be resolved because users, engineers and buyers cannot reliably distinguish platform truth from demonstration narrative.

### 4.3 What is already strategically strong

#### A. Policy is treated as governed execution input

Autonomy does not merely retrieve from documents. It separates indexed knowledge from decision authority, requires human approval for executable controls, compiles a decision model and pins the applicable pack/model to an execution.

This is a materially stronger public-sector proposition than general-purpose “guidance” alone. It supports:

- source precedence;
- jurisdiction and effective dates;
- explicit Must, Must-not and Requires-review controls;
- provenance;
- human approval;
- deterministic publication;
- historical reconstruction.

This should remain central to the product and marketing narrative.

#### B. A case is not confused with a conversation or workflow run

The case-management architecture correctly distinguishes:

- a resident conversation;
- a procedure execution;
- a durable service case;
- a human task;
- an outcome.

That separation matters in public services, where one case can outlive many conversations and procedures, and where completion of an automated run does not mean the public-service obligation is complete.

#### C. Conversation and workflow are deliberately separate

The live resident runtime progressively gathers evidence and then invokes the durable procedure. The procedure handles controlled reads, writes, waits, approvals and evidence. This is a better architecture than encoding every conversational turn as a graph node.

#### D. XFlow can become the assurance spine

Real node progression, immutable canvas snapshots, inputs, outputs, failures and branch context are already present. With replay, evaluation, cost and provenance added, XFlow can support:

- operations;
- debugging;
- complaints and appeals;
- DPO and assurance review;
- ISO 42001 evidence;
- regression analysis;
- customer trust.

#### E. The organisation/service/domain model is a credible scaling mechanism

A public-sector platform needs reusable civic concepts, domain packs and tenant overlays rather than hundreds of unrelated bots. The architecture supports this direction even though the packaging and reuse experience is not yet complete.

---

## 5. Competitive research

## 5.1 Intercom Fin

Intercom presents Fin through a simple operating lifecycle: **Train, Test, Deploy and Analyze**. Train covers content, guidance, attributes, escalation, data connectors, procedures and tasks. Test includes previews, batch testing and simulations. Deploy covers channel and audience rollout. Analyze includes performance, topics, conversations, monitors, scorecards and optimisation.[^fin-collection]

Fin’s Procedures can be drafted from natural-language process descriptions or existing SOPs, with selected attributes and data connectors supplied as context.[^fin-procedures] Live procedures report signals including triggered, pending and resolved conversations.[^fin-reporting]

Fin also has several operational capabilities Autonomy currently describes but has not fully wired:

- previewing behaviour in the authoring context;
- generating tests from prior conversations;
- inspecting the source, guidance and settings behind a poor answer;
- deploying initially to a limited audience;
- real-time performance and topic analysis;
- Monitors that automatically select conversations and evaluate them with scorecards;
- an Operator that can query live metrics and conversations in natural language, propose changes and support an approve-and-ship loop.[^fin-deploy][^fin-monitors][^fin-operator]

Fin’s public material is heavily optimised around customer-service conversations and “resolutions”. It does not prominently describe the statutory policy hierarchy, durable multi-stage casework, legal clocks or civic ontology required by Autonomy. That is an opportunity, not a reason to ignore Fin’s product discipline.

### What Autonomy should learn from Fin

1. **One obvious product loop.** The current Autonomy navigation exposes many capable surfaces but does not make the operational lifecycle as legible as Train, Test, Deploy and Analyze.
2. **Testing should live beside authoring.** Users should be able to preview a procedure, generate scenarios and inspect why a result occurred without navigating through several disconnected screens.
3. **Every live procedure needs immediate performance signals.** Triggered, in progress, completed, failed, handed to a human and cost should be visible on the procedure itself.
4. **Quality monitoring is a product, not a chart.** Monitors, scorecards, thresholds and sampled evidence turn analytics into ongoing operational control.
5. **Insights should lead to an action.** Operator is valuable because it can move from a question to evidence, a proposed diff and a controlled change process.

## 5.2 OpenAI Presence

OpenAI Presence is a managed enterprise product for voice and chat agents. It starts with a specific job, gives the agent only the knowledge and system access required for that job, and lets the organisation define what the agent may do, when approval is required and when a person must take over.[^presence]

Presence combines:

- policies and standard operating procedures;
- guardrails;
- approved actions;
- simulations and evaluations;
- escalation rules;
- production-session review;
- a Codex-powered improvement process in which proposed updates are tested and approved before controlled rollout.[^presence]

The most important lesson is not its model provider. It is its **deployment method**. Presence treats the pre-launch and post-launch system as one managed trust loop. It is not currently self-serve and uses Forward Deployed Engineers and selected partners for deployments. OpenAI’s published performance figures, including 75% resolution for its own English-language phone support and a 15 percentage-point reduction in handoffs over ten days, are vendor claims and should be treated as such.[^presence]

### What Autonomy should learn from Presence

1. **Start from one job and one bounded authority envelope.** Autonomy’s service-wide ambition is valid, but every deployed procedure should have explicit job scope, permissions, approvals and escalation.
2. **Trust must exist before, during and after launch.** Test evidence, live monitoring, incident handling and controlled improvement belong in the same operational model.
3. **A deployment capability is partly a service.** Made Tech’s delivery credibility can be an advantage. The product should support forward-deployed service designers and AI flow builders rather than assume every council will self-configure immediately.
4. **Voice should eventually share the same governed contract.** It should not become a separate voice-bot architecture.

## 5.3 Sierra Agent Studio

Sierra’s public product material shows the most complete authoring and improvement environment of the three comparators.

Agent Studio includes:

- AI-generated Journeys from operating procedures;
- tools and dynamic data;
- real-time Agent Traces during authoring;
- knowledge management;
- automated knowledge-gap detection;
- Expert Answers drafted from how staff resolve edge cases;
- more than 40 pre-built integrations plus a custom integration framework;
- AI simulations, outcome evaluation, regression suites and voice simulations;
- branding, dynamic updates and multimodal input.[^sierra-studio]

Sierra Explorer continuously analyses real conversations, supports natural-language investigation with evidence links, generates actionable recommendations, hands changes to Ghostwriter and compares performance before and after improvement.[^sierra-explorer] Sierra also introduced experiments that A/B test changes against business outcomes, use statistical confidence and support gradual rollout.[^sierra-experiments]

Its trust material emphasises deterministic and controlled system-of-record interactions, supervisor models and a broad compliance posture including ISO 42001.[^sierra-trust]

### What Autonomy should learn from Sierra

1. **Authoring needs a co-builder.** The current Canvas proves flexibility, but a service owner should be able to describe a process or upload an SOP and receive an editable, source-linked draft.
2. **Traces should be present while building, not only after execution.** Preview traces make data mapping, branching and policy behaviour understandable before release.
3. **Knowledge gaps should be detected from real work.** Autonomy should identify questions it cannot answer, evidence it repeatedly requests and policy areas causing handoff.
4. **Regression and experimentation should be native.** Proposed changes should be evaluated against historical and synthetic scenarios, then optionally piloted to a controlled cohort.
5. **An integration framework matters more than a long static catalogue.** Made Tech needs a repeatable adapter contract, certification tests and tooling for customer-specific systems.

## 5.4 Comparative matrix

| Capability | Autonomy now | Fin | Presence | Sierra |
|---|---|---|---|---|
| Knowledge and guidance | Strong governed-source model; mixed operational UX | Mature support-content and guidance workflow | Job-scoped knowledge and policy | Mature knowledge management plus gap detection |
| Procedure authoring | Flexible persisted Canvas, contract model and AI policy blueprint | Guided Procedures, SOP drafting and data connectors | Deployment-led workflow design | No-code Journeys, AI drafting and Ghostwriter |
| Actions and integrations | Canonical tools, first-party case connector, many fixtures | Data connectors and procedure actions | Approved actions with restricted access | 40+ integrations and custom framework |
| Real execution trace | Strong XFlow vertical slice | Answer/procedure inspection | Production session and evaluation evidence | Real-time Agent Traces |
| Simulation and regression | Mostly mocked product surfaces | Preview, batch tests and simulations | Simulations and evaluations are core | Large-scale simulations, regression and voice sims |
| Release control | Version primitives exist; release UI not authoritative | Audience/channel rollout | Controlled rollout after approval | Gradual rollout and experiments |
| Live quality monitoring | Early/illustrative | Analyze, Topics, Monitors and Scorecards | Production sessions and escalations drive improvement | Always-on evaluation and Explorer |
| Improvement agent | Conceptual Monitor/Operator | Operator queries evidence and proposes changes | Codex proposes changes for approval | Explorer plus Ghostwriter |
| Outcome/ROI | Hypothesis-led, no governed ledger yet | Outcome/resolution metrics and ROI tooling | Job outcomes and operational performance | Outcome-based pricing and experiments |
| Omnichannel | Web strongest; other channels largely future | Chat, email, phone and other channels | Voice and chat | Cross-channel, including voice |
| Durable case management | Strong public-service-native architecture | Conversation-centric | Workflow/job-centric in public material | Customer journey/memory-centric in public material |
| Policy hierarchy and statutory decisioning | Strong differentiator | Not prominent in reviewed material | Policies and rules, less public detail on legal hierarchy | Guardrails and deterministic actions, less public detail on statutory hierarchy |
| Civic ontology and tenant overlays | Strong differentiator | Not evident | Not evident | Not evident |
| Public-sector assurance and audit reconstruction | Designed deeply; operational evidence incomplete | Enterprise controls, customer-service framing | Strong trust-led deployment | Strong enterprise trust and compliance |

## 5.5 Strategic conclusion from the benchmark

Autonomy is **not behind because it lacks ideas**. In several areas, it has a more sophisticated architecture than the products reviewed.

It is behind because the competitors have turned their architecture into an operational product loop:

> configure → test → release → observe → diagnose → improve

Autonomy currently has many of those nouns, but not yet one dependable loop joining them.

---

## 6. The obvious gaps

## 6.1 Gap one: product truth and telemetry

The service Overview calls functions from the deterministic Autonomy registry even though real executions, cases, tasks and node executions are available through Supabase RPCs elsewhere. Outcomes similarly renders a deterministic 12-week series and static proposals. Assurance and Releases use stored scenario/release records and client-side toasts.

This creates four problems:

1. **Users cannot trust what a number means.** “Open executions” may not be the executions visible in XFlow.
2. **Engineering has two product realities.** New runtime work does not automatically improve leadership or operational screens.
3. **Value cannot be proved.** A dashboard built from invented trend data cannot support a business case.
4. **The demo can contradict itself.** A newly created case may appear in Cases but not affect Overview, Outcomes or ROI.

### Required response

Create one governed telemetry model and make all operational surfaces consume it. The dashboard should show zero, sparse or incomplete values honestly until sufficient evidence exists.

## 6.2 Gap two: no authoritative outcome model

An execution can complete, a case can be created and a resident can receive confirmation, but Autonomy does not yet have one explicit product concept that answers:

- What outcome was the procedure intended to achieve?
- What evidence proves it occurred?
- Was it achieved autonomously or with human involvement?
- Was it achieved within the statutory or service deadline?
- Was the outcome later reversed, appealed or reopened?
- What did it cost?
- What baseline did it improve against?

Without this, “autonomous resolution” risks becoming a convenient but ambiguous metric.

### Required response

Add an **Outcome Definition and Outcome Fact** model.

An outcome definition should include:

- outcome key and human-readable label;
- service area and procedure applicability;
- success, partial-success and failure predicates;
- evidence requirements;
- whether the outcome closes a task, execution or case;
- applicable deadline;
- resident confirmation or feedback requirement;
- financial/benefit category;
- owner and version.

An outcome fact should record:

- the execution, case, conversation and procedure version;
- the achieved outcome and timestamp;
- evidence links;
- human involvement;
- policy and decision-model versions;
- variable platform cost;
- any subsequent reversal or reopening.

## 6.3 Gap three: test, assurance and release are not yet a control plane

The architecture correctly calls for authored scenarios, edge cases, regression tests, policy comparisons, connector fixtures, safety tests, accessibility, human-review tests and performance tests. The current product surfaces demonstrate the desired experience, but most results are static.

The platform therefore lacks the mechanism used by Fin, Presence and Sierra to make agent change safe at scale.

### Required response

Turn an assurance scenario into an executable, versioned object with:

- initial conversation or trigger;
- resident persona and facts;
- connector fixture state;
- expected procedure routing;
- expected questions/evidence;
- expected policy decisions;
- expected writes and notifications;
- expected human handoff;
- expected outcome;
- deterministic assertions;
- optional model-based quality graders;
- linked failure evidence.

A release bundle should pin:

- source versions;
- policy-pack and decision-model versions;
- procedure manifest and invocation contract;
- canvas/workflow version;
- case-type version;
- connector capability/configuration versions;
- model and prompt configuration where material;
- passed assurance run IDs;
- approvers and rollback target.

Promotion should atomically activate that bundle for a channel/audience and record the audit event.

## 6.4 Gap four: the continuous-improvement loop is illustrative

Autonomy already has a compelling concept for Monitor/Operator. What is missing is the data and workflow beneath it.

The platform should identify:

- unresolved or abandoned citizen goals;
- repeated clarification;
- low-confidence routing;
- missing knowledge;
- policy conflicts;
- common human amendments;
- evidence bottlenecks;
- connector failures;
- human-review delays;
- SLA risk;
- high-cost model/tool paths;
- complaints, appeals and reopened cases.

It should then create a reviewable proposal linked to evidence, not merely a textual recommendation.

### Required response

A proposal should be typed as one of:

- knowledge-source addition or amendment;
- policy-control proposal;
- procedure/canvas diff;
- resident-contract/question diff;
- connector mapping/configuration change;
- test addition;
- monitor/scorecard addition;
- operational staffing/escalation recommendation.

Every proposal should include the observed problem, evidence set, estimated impact, risks, before/after diff, tests to run and accountable reviewer.

## 6.5 Gap five: authoring remains too engineering-led

The Canvas is powerful, but leading products reduce the initial authoring burden by turning descriptions and SOPs into a structured first draft. Autonomy’s AI Service Blueprint work begins to do this for policies, facts, procedures and connector capabilities, but it is not yet the dominant way a service owner creates a service.

### Required response

Create a guided service-authoring workflow:

1. Define the public-service outcome.
2. Add or select the governing sources.
3. Analyse sources and review proposed controls.
4. Generate resident facts/questions and procedure stages.
5. Bind required capabilities to connectors.
6. Generate a draft procedure and case type.
7. Preview and simulate.
8. Assign owners and approvers.
9. Publish a release bundle.

The Canvas should remain available for advanced configuration, but not be the only practical route.

## 6.6 Gap six: channel and identity execution

The architecture is channel-neutral, but the proven resident path is web. Production-grade assurance also requires more than a preview adapter.

### Required response

Prioritise channel and identity in this order:

1. web conversation;
2. SMS continuation and notifications;
3. WhatsApp;
4. staff-assisted conversation;
5. email;
6. voice.

Identity should use a provider interface with:

- assurance policy;
- permitted methods;
- attempt limits;
- expiry;
- verified scopes;
- provider evidence;
- step-up rules;
- redaction and transcript behaviour;
- fraud/abuse signals.

Do not build a separate flow for each channel. Each channel should render or translate the same structured runtime actions.

## 6.7 Gap seven: connector readiness and ecosystem

The connector catalogue is visually rich and the canonical capability approach is sound. The remaining gap is operational certainty.

For each capability, Autonomy needs:

- typed input/output schema;
- authentication and scopes;
- read/write classification;
- idempotency expectations;
- dry-run behaviour;
- error taxonomy;
- retry and timeout policy;
- audit/redaction rules;
- rate and cost limits;
- fixture contract;
- conformance tests;
- live-adapter certification status.

A small number of deeply proven connectors is more valuable than a large directory of descriptive connector pages.

## 6.8 Gap eight: platform operability and environment drift

Recent migration and RLS recovery work shows that deployment state can diverge from repository intent. This is normal during rapid construction, but it becomes a serious risk when the product claims auditability and controlled release.

The open draft PR #758 is particularly relevant. It addresses duplicate migration versions, hidden RPC errors, pooled-session RLS assumptions and disappearing case types. Until this is resolved and deployed, the Housing Hazards golden path is vulnerable at its configuration foundation.

### Required response

Add an environment health surface or automated release check that verifies:

- required migrations and versions;
- required RPC signatures;
- required Edge Functions and versions;
- published service bootstrap artefacts;
- connector secrets and health;
- policy pack and model activation;
- resident contract publication;
- case-type publication;
- current frontend version;
- synthetic golden-path result.

This should become a prerequisite for calling an environment demo-ready or production-ready.

---

## 7. Short-term objective: the Housing Hazards golden path

## 7.1 The demo proposition

The near-term demonstration should be simple enough to explain in one sentence:

> **A resident reports a housing hazard in natural language; Autonomy applies the organisation’s published policy, gathers the right evidence, creates a real Housing Hazards case, routes any required human review, communicates the next action and shows the complete audit trail.**

The demonstration should prove six things:

1. the experience is driven by published service configuration rather than hardcoded React branching;
2. policy changes can alter the questions or decisions safely;
3. the workflow can combine deterministic, agentic and human steps;
4. the result is a durable case, not merely a completed chat;
5. the same record is visible to resident, operator and caseworker;
6. the platform can show operational value using real events.

## 7.2 Recommended resident journey

### Entry

- Resident opens Camden Housing or another branded Housing front door.
- They can choose **Report a housing hazard** or describe the problem naturally.
- The capability router identifies the published Housing Hazards procedure.

### Immediate safety and vulnerability

Before identity or lengthy evidence capture, the runtime asks the minimum questions needed to identify immediate danger, for example:

- active water ingress near electrics;
- fire, gas or structural danger;
- inability to safely remain in the home;
- child, disability, respiratory or other material vulnerability.

These questions should be derived from the current published decision model and resident contract.

### Property assurance

- house number;
- postcode;
- surname;
- property/tenancy lookup through the canonical occupancy capability.

For the demo, a fixture-backed NEC/MRI adapter is acceptable if it is clearly labelled internally and behaves through the same canonical contract as a live adapter.

### Evidence capture

The runtime progressively gathers only relevant facts, such as:

- hazard type;
- rooms or areas affected;
- severity and duration;
- active leak/condensation/mould indicators;
- prior report or repair history, retrieved where available;
- photographs or video, optional unless the policy genuinely requires them;
- contact preference and access needs;
- consent and any required declarations.

### Review and submission

The resident sees a structured summary and explicitly submits it.

### Governed execution

The published procedure should then:

1. retrieve tenancy/property context;
2. classify and summarise the hazard;
3. evaluate the published Housing Hazards decision model;
4. route emergency or vulnerability cases to an appropriate human gate where required;
5. create the durable Autonomy Housing Hazards case using the published case-type version;
6. create deadlines/statutory clocks from policy-derived configuration;
7. create any inspection, repair or follow-up action that is in scope for the demo;
8. send a real or controlled GOV.UK Notify confirmation;
9. produce the resident completion payload and audit evidence.

### Completion

The resident receives:

- a genuine case reference;
- the assessed route or priority in understandable language;
- what happens next;
- when they should expect an update;
- how to add evidence, check status or request a person;
- a transparent explanation when a human is reviewing the case.

## 7.3 Operator and caseworker demonstration

Immediately after resident submission:

- XFlow shows the actual node-by-node execution;
- the case appears in the Housing caseworker queue;
- the case carries the resident facts, evidence, policy context, deadlines and linked execution;
- a vulnerable or consequential case displays a prominent human-review task;
- the reviewer records a rationale and selects an allowed outcome;
- the execution resumes from the suspended Gatekeeper node;
- the resident status updates accordingly.

This is the moment the product stops looking like a chatbot and starts looking like a service operating platform.

## 7.4 Configuration demonstration

A second, optional part of the demo should prove policy-driven change:

1. open the local Housing Hazards policy source in a sandbox;
2. change one emergency condition or evidence requirement;
3. re-analyse and show the source-linked proposed control;
4. run the same resident scenario against current and proposed versions;
5. show the changed question, route or human-review requirement;
6. demonstrate that production behaviour remains unchanged until review and publication.

This should be a controlled comparison, not a live edit to the production service.

## 7.5 Definition of done

The golden path is complete only when all of the following are true:

- [ ] Case-type persistence recovery is merged, migrations applied and the published Housing Hazards type remains visible after navigation and refresh.
- [ ] The published resident contract is loaded by key and its version appears in session/message metadata.
- [ ] The resident journey does not depend on procedure-key-specific React branching.
- [ ] Required facts, choices and wording can be changed through the resident experience editor and affect a new session.
- [ ] A submitted report invokes the persisted procedure through the STAR executor.
- [ ] The Autonomy CreateCase node uses the published Housing Hazards schema and validates required mappings.
- [ ] Exactly one durable case is created for a submission, including safe retries.
- [ ] The case and execution are linked in both directions.
- [ ] XFlow shows completed, running, waiting and failed node states from real node executions.
- [ ] A human-review task is created where configured, displays the allowed decisions and can resume the execution.
- [ ] The resident receives a case reference only when the linked case exists.
- [ ] GOV.UK Notify is real or explicitly controlled as a fixture; delivery status is not invented.
- [ ] The Housing Overview updates from the new execution/case/task within the agreed refresh interval.
- [ ] The demo can be reset to a known state without manual database surgery.
- [ ] A synthetic smoke test runs the full path after every deployment.

---

## 8. Real Overview and operational telemetry

## 8.1 Principle

The Overview should become a **thin read model over operational truth**. It should not calculate business logic independently and should not mix fixtures with live records without a visible label.

The initial real Overview can be modest. A sparse dashboard that accurately says “3 executions, 1 case, 1 waiting for review” is more credible than a polished twelve-week trend that did not happen.

## 8.2 Minimum event model

Autonomy should emit or derive standard events such as:

- conversation started;
- capability selected or routed;
- assurance attempted/completed/failed;
- resident fact captured/skipped;
- procedure invoked;
- execution started/completed/failed/waiting;
- node started/completed/failed;
- policy decision produced;
- connector read/write attempted/completed/failed;
- case created/updated/closed/reopened;
- human task created/assigned/completed/overdue;
- deadline started/at risk/breached/completed;
- notification attempted/delivered/failed;
- resident handback requested/completed;
- outcome achieved/failed/reversed;
- resident feedback received.

These events can be sourced from existing transactional tables initially. A dedicated append-only telemetry/outcome fact layer can follow as volume grows.

## 8.3 Minimum real metrics

### Operational now

| Metric | Definition | Likely source |
|---|---|---|
| Executions started | Count of STAR executions started in period | `star_executions` |
| Open executions | Running, awaiting async/review, or otherwise non-terminal | `star_executions` |
| Completed / failed | Terminal status counts | `star_executions` |
| Cases created | Durable cases opened in period | `service_cases` |
| Open human reviews | Open/assigned/in-review case tasks | `case_tasks` |
| SLA state | On-track, at-risk and breached cases/deadlines | `service_cases`, case deadlines |
| Median time to case creation | Execution start to linked case creation | execution/case links |
| Median human-review wait | Task creation to completion | `case_tasks` |
| Node/tool failures | Failed node executions grouped by type/connector | `node_executions` |
| Notification delivery | Attempted/delivered/failed | notification/audit records |

### Next, once the resident funnel is consistently instrumented

- capability selection rate;
- completion and abandonment rate;
- repeated clarification rate;
- evidence upload/drop-off;
- assurance failure rate;
- autonomous completion rate;
- human involvement rate;
- time to resident-confirmed outcome;
- resident effort, measured by turns/actions and elapsed time;
- resident feedback or service satisfaction.

### Later, once cost and baseline data are available

- platform variable cost per outcome;
- allocated human handling cost;
- cost per successful outcome;
- capacity released;
- avoided repeat contact;
- avoided failed visit/rework;
- cashable savings;
- cost avoidance and risk reduction.

## 8.4 Metric definitions must be governed

Every visible metric should have:

- a plain-English definition;
- numerator and denominator;
- inclusion/exclusion rules;
- source tables/events;
- refresh time;
- applicable service/procedure versions;
- owner;
- data quality status;
- last successful calculation;
- drill-through to supporting records.

This is particularly important for “autonomous resolution”. A recommended definition is:

> **Successful outcomes achieved without a human decision or casework action, divided by all eligible completed outcomes in the period.**

The denominator must exclude abandoned, duplicate, test and ineligible records. The metric should be complemented by outcome quality and policy conformance so teams do not optimise only for automation.

## 8.5 Suggested first Overview composition

### Header

- live procedure versions;
- environment health;
- last telemetry refresh;
- visible badge: Live data, Demo fixtures, or Mixed.

### Signal row

- executions started today;
- cases created today;
- open human reviews;
- SLA at risk/breached;
- successful outcomes, when defined.

### Main panel

A real execution/case activity stream, joining:

- resident/citizen identifier or redacted display;
- procedure/version;
- case reference;
- status;
- current node or waiting reason;
- statutory/SLA state;
- channel;
- started time.

### Attention panel

Derived from real conditions:

- overdue human task;
- failed connector write;
- execution stalled beyond threshold;
- deadline at risk;
- repeated failed assurance;
- failed notification;
- missing outcome evidence.

### Value panel

Initially show operational value, not speculative money:

- cases created without staff re-keying;
- minutes to case creation;
- percentage with complete required evidence;
- human reviews completed within target;
- repeat contact avoided, only when measurable.

---

## 9. Benefit and ROI model

## 9.1 Do not lead with fabricated savings

The current Services page contains hardcoded savings values explicitly described in code as demo showcase figures pending a governed outcome source. Those values should not be allowed to become perceived product truth.

Autonomy needs to distinguish five benefit types:

1. **Cashable savings**
   - budget or supplier expenditure genuinely removed;
   - posts not recruited or contracts reduced;
   - licences retired.

2. **Capacity released**
   - staff minutes saved but retained for higher-value work;
   - reduction in manual triage, re-keying, chasing or summarisation.

3. **Cost avoidance**
   - future demand absorbed without equivalent headcount growth;
   - reduced escalation, rework, no-access or repeat contact.

4. **Service and resident value**
   - faster outcome;
   - fewer contacts and less repeated evidence;
   - accessibility and channel choice;
   - improved satisfaction and trust.

5. **Compliance and risk value**
   - fewer statutory breaches;
   - stronger evidence and audit reconstruction;
   - earlier vulnerability or safeguarding detection;
   - reduced complaint, compensation and legal exposure.

These should not be added into one total unless the categories and assumptions are transparent.

## 9.2 Benefit ledger

Create a versioned benefit model per service/procedure with:

- baseline period and source;
- baseline volume;
- baseline unit cost or staff effort;
- target activity/outcome;
- observed Autonomy volume;
- observed human involvement;
- observed platform cost;
- realised or estimated benefit;
- benefit type;
- confidence level;
- evidence owner;
- validation date;
- notes and exclusions.

### Suggested confidence labels

- **Observed:** directly measured from authoritative operational/financial systems.
- **Validated estimate:** agreed methodology using measured volumes and sampled effort.
- **Planning assumption:** used for a business case but not yet validated.
- **Illustrative demo:** not suitable for a customer claim.

## 9.3 Core calculations

### Capacity released

```text
eligible successful outcomes
× baseline human minutes per outcome
− actual human minutes used
= net staff minutes released
```

### Operational value

```text
net staff hours released × agreed loaded hourly cost
+ verified rework / repeat-contact / failed-visit cost avoided
− platform variable cost
− incremental service/support cost
= estimated operational value
```

### Cost per successful outcome

```text
model + connector + notification + infrastructure variable cost
+ allocated human review cost
+ allocated managed-service cost
÷ successful governed outcomes
```

### Net financial position

```text
cashable savings + validated cost avoidance
− subscription / managed service / implementation cost
```

Capacity released should be shown separately unless the customer has a credible mechanism to convert it into cash or increased service output.

## 9.4 Housing Hazards value measures

For the golden slice, prioritise measurable operational proof:

- resident completion rate;
- time from first contact to case creation;
- required evidence completeness;
- percentage of cases correctly routed without staff re-keying;
- human-review rate and wait time;
- statutory clock started correctly;
- confirmation delivered;
- repeat contact within seven days;
- staff handling minutes per case;
- cases at risk of breach;
- reopened/reclassified cases.

The Blueprint’s 30,000-property housing concierge economics, including the £1.1m to £1.5m current-cost range and £400k to £700k potential released cost, are useful discovery hypotheses. They should remain clearly labelled hypotheses until client baselines validate them.

---

## 10. Recommended product lifecycle

Autonomy should rationalise its operating model into six stages:

## 10.1 Train

- sources and sync;
- source authority and lifecycle;
- policy packs and controls;
- decision models;
- ontology and shared facts;
- guidance, tone and escalation.

## 10.2 Build

- capabilities and procedure manifest;
- resident contract;
- case type;
- Canvas workflow;
- connector capability mappings;
- outcome definition;
- human roles and approvals.

## 10.3 Test

- interactive preview;
- historical/batch routing tests;
- synthetic multi-turn simulations;
- connector fixtures and dry runs;
- deterministic assertions;
- model-based quality graders;
- safety, accessibility and policy tests;
- regression comparison.

## 10.4 Release

- immutable release bundle;
- assurance evidence;
- approvals;
- environment validation;
- channel/audience;
- staged rollout;
- rollback.

## 10.5 Operate

- live conversations, executions, cases and tasks;
- attention and incidents;
- XFlow and evidence;
- SLA/statutory control;
- cost and outcome monitoring;
- resident and staff handoff.

## 10.6 Improve

- outcomes and trends;
- quality monitors and scorecards;
- knowledge/evidence gaps;
- policy exceptions and conflicts;
- failure clustering;
- improvement proposals and diffs;
- experiments;
- controlled re-release.

This lifecycle absorbs the current Assurance, Releases, Outcomes, Test, Deploy, Analyze and Monitor screens into a more understandable operating model without discarding their intent.

---

## 11. Short-term delivery priorities

## P0: stop-the-line coherence work

### P0.1 Resolve case-type persistence and deployment drift

- finish review and merge of PR #758 or replace it with an equivalent verified correction;
- apply and verify the migration sequence;
- confirm published Housing Hazards case types survive refresh and environment redeployment;
- add migration-version collision checks permanently.

### P0.2 Create the Housing Hazards release bundle

Pin and verify:

- policy sources and pack;
- decision model;
- resident contract;
- procedure/canvas;
- case-type version;
- connector mappings;
- outcome definition;
- assurance scenarios;
- notification configuration.

This can initially be represented by a deployment manifest before the full Release Manager is implemented.

### P0.3 Make the golden path deterministic and resettable

- one known resident/property fixture;
- one normal path;
- one vulnerable/human-review path;
- one connector-failure path;
- one policy-change comparison;
- one environment reset/bootstrap command;
- one synthetic end-to-end smoke test.

### P0.4 Replace Housing Overview mock data

Use real executions, cases, tasks, deadlines and XFlow state. Remove or visibly label any remaining fixtures.

### P0.5 Remove ungrounded Housing savings from the primary story

Replace them with:

- real activity counts;
- data status;
- a baseline setup prompt;
- illustrative assumptions only in a clearly marked ROI model.

## P1: make the platform safe to change

### P1.1 Executable assurance MVP

Implement five golden scenarios:

1. baseline hazard;
2. declared vulnerability;
3. no photo but serious risk;
4. connector unavailable;
5. resident withdraws or does not consent.

Each should execute against the staged release bundle and assert routing, policy, case creation, notification and outcome.

### P1.2 Authoritative release and rollback

Promotion should activate a pinned bundle and write audit evidence. Rollback should restore the prior bundle for new sessions while preserving historical execution pins.

### P1.3 Outcome registry and facts

Make successful Housing Hazards case creation the first explicit outcome, then extend to inspection arranged, emergency action initiated and case completed.

### P1.4 Environment readiness check

Add a single “Demo ready”/“Deployment ready” report with migration, function, publication, connector and smoke-test status.

## P2: begin the Fin/Sierra-style operating loop

### P2.1 Monitors and scorecards

Start with:

- policy conformance;
- correct hazard route;
- required evidence completeness;
- prohibited promises;
- appropriate human escalation;
- resident explanation quality;
- case/write success.

### P2.2 Knowledge and procedure gaps

Detect common unresolved goals, repeated questions and cases where staff add information that the resident process could have captured.

### P2.3 Improvement proposals

Generate evidence-linked proposals for review, initially limited to resident wording/questions and test additions before allowing workflow or policy changes.

---

## 12. Long-term roadmap

## Horizon 1: one trustworthy product slice, now to approximately three months

Objective: prove that Autonomy is a working product rather than a collection of advanced prototypes.

Deliver:

- Housing Hazards golden path;
- real Overview;
- outcome facts;
- executable assurance MVP;
- release bundle and rollback;
- deployment readiness;
- honest benefit model;
- coherent product documentation.

Success evidence:

- repeated end-to-end demos without manual recovery;
- one customer environment or isolated pilot path;
- complete audit reconstruction;
- measured time-to-case and human involvement;
- no unlabelled mock data on the golden path.

## Horizon 2: governed service operations platform, approximately three to nine months

Objective: create the complete Train, Build, Test, Release, Operate, Improve loop.

Deliver:

- simulation and regression service;
- monitor/scorecard framework;
- production analytics and natural-language investigation;
- improvement proposal workflow;
- controlled cohort rollout;
- connector conformance SDK and priority live adapters;
- channel-neutral SMS/WhatsApp continuation;
- production identity provider interface;
- reusable Housing domain pack and tenant overlay experience;
- second procedure reusing the same policy, case, connector and outcome primitives.

Success evidence:

- two or more procedures share platform primitives;
- a production issue is detected, diagnosed, changed, tested and released through Autonomy;
- a policy change is safely assessed and published without frontend code;
- improvement can be measured before and after release.

## Horizon 3: public-sector agent platform, approximately nine to eighteen months

Objective: become the product Made Tech can deploy across Housing and local government, rather than a single-client application.

Deliver:

- domain-pack marketplace and tenant overlays;
- connector marketplace and customer adapter tooling;
- full multi-channel delivery including voice where justified;
- agent-to-agent/API invocation;
- long-running proactive/outbound journeys;
- advanced identity, delegation and consent;
- cost/model routing and provider resilience;
- independent assurance and ISO 42001 evidence automation;
- commercial outcome metering;
- managed procedure operations.

Success evidence:

- repeatable deployment into multiple organisations;
- measurable configuration reuse;
- bounded deployment lead time;
- customer-specific policy without code forks;
- reliable operational and commercial outcome reporting.

## Horizon 4: a public-sector-native Fin, beyond eighteen months

Objective: allow public bodies and Made Tech forward-deployed teams to create, operate and continuously improve autonomous services across hundreds of citizen goals.

The mature product would offer:

- a natural-language and visual service builder;
- governed policy compilation;
- reusable public-service domain models;
- comprehensive connector and action ecosystem;
- web, messaging, email, voice, staff and API channels;
- durable multi-stage case and workflow orchestration;
- simulations, regressions, monitors, scorecards and experiments;
- evidence-grounded improvement agents;
- controlled releases and rollback;
- complete outcome and benefit measurement;
- sovereign, auditable deployment choices;
- human accountability at every consequential boundary.

---

## 13. What to copy, what not to copy

## Copy or adapt

### From Fin

- one legible lifecycle;
- procedure-level live signals;
- preview, batch and simulation as distinct test modes;
- audience-based rollout;
- monitors and scorecards;
- natural-language operational analysis;
- evidence-linked improvement actions.

### From Presence

- job-scoped knowledge and permission envelopes;
- pre-launch and post-launch trust as one system;
- explicit approval and escalation policies;
- forward-deployed implementation model;
- tested proposals and controlled rollout;
- shared voice/chat governance.

### From Sierra

- AI-assisted creation from SOPs;
- real-time authoring traces;
- knowledge-gap detection;
- learning from expert case resolution;
- integration framework and certification;
- large-scale simulation and regression;
- Explorer-style evidence-grounded analysis;
- experiments with statistical confidence.

## Do not copy

- treating every service as customer support;
- treating a conversation resolution as the final public-service outcome;
- using natural-language guidance as the sole policy control;
- conflating a case with a chat thread;
- optimising automation rate without outcome quality and legality;
- allowing model-generated changes to bypass accountable review;
- launching many channels before one governed end-to-end transaction is reliable;
- reporting ROI before baselines and outcome evidence exist;
- creating a proprietary workflow language that prevents versioned export or exit.

---

## 14. Product and technical decisions to preserve

Several current architectural decisions should be treated as non-negotiable unless strong evidence emerges:

1. **Conversation runtime and operational workflow remain separate.**
2. **Cases remain durable records independent of executions.**
3. **Indexed knowledge does not automatically become decision authority.**
4. **Approved policy controls compile into a versioned model.**
5. **Every execution pins its relevant policy and workflow artefacts.**
6. **Consequential actions use typed, approved tools rather than invented API calls.**
7. **Human review is a durable task with permitted outcomes and rationale.**
8. **The frontend renders structured actions rather than owning service logic.**
9. **Facts, decisions, writes and outcomes retain provenance.**
10. **Public-service outcomes, not model activity, are the unit of value.**

---

## 15. Risks and mitigations

| Risk | Consequence | Mitigation |
|---|---|---|
| Mixed mock and live data | Loss of buyer/user trust; misleading decisions | Visible data-status labels; remove mocks from golden path; one telemetry source |
| Deployment drift | Demo or production failure despite merged code | Environment readiness checks; migration/function manifests; synthetic smoke test |
| Over-expansion | Many attractive screens, no reliable service | Feature freeze outside golden path and required control plane |
| Automation-rate gaming | Poor or unsafe outcomes presented as success | Outcome quality, policy conformance and reversals alongside autonomy rate |
| Connector fixtures mistaken for live integrations | False confidence in deployability | Adapter status, certification and fixture labels; conformance tests |
| Policy extraction treated as authority | Incorrect consequential decisions | Preserve human acceptance, provenance, deterministic publication and pinning |
| Human review becomes invisible backlog | Statutory delay and resident harm | Real attention queue, due/escalation timers and staffing metrics |
| Improvement agent changes too much too early | Uncontrolled service drift | Begin with evidence and proposals; limited change types; mandatory tests/review |
| ROI claims outrun evidence | Commercial and reputational damage | Benefit ledger, confidence levels and buyer-agreed baselines |
| Public-sector uniqueness creates excessive complexity | Slow authoring and adoption | Domain packs, guided creation, progressive configuration and sensible defaults |

---

## 16. Recommended north-star and supporting metrics

### North-star measure

> **Verified public-service outcomes completed within the applicable policy and service deadline, with the required evidence and appropriate human involvement.**

This is intentionally not “messages answered” or “workflows completed”.

### Supporting measures

- successful outcome rate;
- policy-conformance rate;
- deadline/SLA performance;
- autonomous successful outcome rate;
- human-review rate and review latency;
- time to outcome;
- resident effort and abandonment;
- evidence completeness;
- connector/write reliability;
- reversal, reopening, complaint and appeal rate;
- variable cost per successful outcome;
- capacity released;
- resident satisfaction/trust;
- incidents and near misses.

---

## 17. Recommended immediate decision

Approve a **bounded coherence programme** before further horizontal feature expansion.

The programme should produce:

1. one dependable Housing Hazards resident-to-case journey;
2. one real service Overview powered by operational data;
3. one explicit outcome and benefit model;
4. one executable assurance suite;
5. one authoritative release bundle and rollback path;
6. one deployment readiness report;
7. one evidence-linked improvement proposal workflow.

During this period, avoid new service-area demos, broad new channel work, decorative analytics and additional connector catalogue expansion unless directly required by the Housing Hazards path.

The strategic opportunity remains strong. The architecture is not the weak point. The priority is to turn the strongest existing components into one product that tells the truth, proves an outcome and can safely improve itself.

---

## Appendix A: proposed backlog epics

| Epic | Priority | Outcome |
|---|---|---|
| Housing Hazards golden path | P0 | Resident report creates a real governed case and visible execution |
| Case-type persistence and environment recovery | P0 | Published configuration is durable and deployable |
| Real Housing Overview | P0 | Operational screen reflects actual executions, cases and tasks |
| Demo bootstrap and smoke test | P0 | Repeatable demo state and automated end-to-end verification |
| Outcome definition and fact model | P1 | Clear, evidenced success/failure for procedures and cases |
| Assurance execution service | P1 | Real scenarios and regressions gate release |
| Release bundle and rollback | P1 | Atomic, auditable deployment of pinned artefacts |
| Benefit ledger and baseline setup | P1 | Honest ROI and capacity reporting |
| Monitors and scorecards | P2 | Continuous quality/policy evaluation |
| Improvement proposals | P2 | Evidence becomes governed product change |
| Connector certification framework | P2 | Repeatable path from fixture to live adapter |
| Channel-neutral continuation | P2 | Web, SMS and WhatsApp share one runtime contract |
| Guided service authoring | P2 | Service owners can build from outcomes, sources and SOPs |
| Experiments and cohort rollout | P3 | Changes prove value before broad release |
| Voice and long-horizon journeys | P3 | Mature omnichannel and proactive service delivery |

---

## Appendix B: source notes

### Internal material

- `autonomy-architecture-handoff(1).md`
- `autonomyuserguide.md`
- `Autonomous Public Services - The Blueprint v1.3.pdf`
- Repository implementation and recent pull requests in `john-veehq/vee-gtm-genius`, reviewed 27 July 2026.

### Official external research

[^fin-collection]: [Intercom, Fin AI Agent help collection](https://www.intercom.com/help/en/collections/6485365-fin-ai-agent)
[^fin-procedures]: [Intercom, Building Fin Procedures](https://www.intercom.com/help/en/articles/13449439-building-fin-procedures)
[^fin-reporting]: [Intercom, Report on Fin Procedures](https://www.intercom.com/help/en/articles/13170674-report-on-fin-procedures)
[^fin-deploy]: [Intercom, Deploy Fin AI Agent over chat](https://www.intercom.com/help/en/articles/8286630-deploy-fin-ai-agent-over-chat)
[^fin-monitors]: [Intercom, How to create a Monitor](https://www.intercom.com/help/en/articles/14170917-how-to-create-a-monitor) and [Reporting on Monitors](https://www.intercom.com/help/en/articles/14171667-reporting-on-monitors)
[^fin-operator]: [Intercom, How to use Fin Operator](https://www.intercom.com/help/en/articles/14707475-how-to-use-fin-operator) and [Use Fin Operator for reporting and analysis](https://www.intercom.com/help/en/articles/14707476-use-fin-operator-for-reporting-and-analysis)
[^presence]: [OpenAI, Introducing OpenAI Presence](https://openai.com/index/introducing-openai-presence/)
[^sierra-studio]: [Sierra, Agent Studio](https://sierra.ai/uk/product/agent-studio)
[^sierra-explorer]: [Sierra, Explorer](https://sierra.ai/product/explorer)
[^sierra-experiments]: [Sierra, Let your customers shape your agents](https://sierra.ai/uk/blog/let-your-customers-shape-your-agents)
[^sierra-trust]: [Sierra, Trust and reliability](https://sierra.ai/uk/product/trust-and-reliability)
