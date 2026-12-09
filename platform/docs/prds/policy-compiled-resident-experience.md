# PRD: Policy-Compiled Resident Experience

## Document status

**Status:** Proposed  
**Product area:** Autonomy Public Services  
**Primary surface:** Service area → Procedures → Edit resident experience  
**Related surfaces:** Train, Policy packs, Controls, Procedure Canvas, Case configuration, Connectors, Identity, Resident Showcase, Test, Releases, XFlow  
**Primary outcome:** Officers review and refine an evidence-backed resident journey rather than starting from a blank form.  
**Reference implementation:** Housing → Report Damp and Mould → Housing Hazard case  
**Implementation principle:** AI interprets and proposes; deterministic compilation validates and assembles; accountable officers approve; the published runtime enforces an immutable contract version.

---

## 1. Executive summary

Autonomy already contains most of the information required to produce a high-quality first draft of a resident experience:

- governed policy-pack sources;
- AI-derived resident facts and suggested questions;
- approved policy controls and their target decisions;
- a compiled decision model;
- a procedure and its Canvas graph;
- connector capability contracts;
- identity and assurance policies;
- a published or draft case-type schema;
- service-level presentation settings;
- an immutable procedure invocation contract runtime.

The current Resident Experience editor does not combine these inputs. It loads only procedure presentation metadata and the latest published invocation contract. When no contract exists, the officer receives an almost empty form and must manually recreate information that Autonomy has already inferred elsewhere.

This PRD introduces a **Policy-Compiled Resident Experience** capability. Autonomy will assemble a governed resident-experience draft from the service configuration, explain every recommendation, identify missing or conflicting setup, and let an officer approve, edit, reject or lock individual decisions before publishing a new immutable contract version.

The intended officer experience is:

```text
Create or select a procedure
→ Attach or resolve its policy context
→ Autonomy analyses the procedure, controls, case type and connectors
→ A complete resident-experience draft is prepared
→ Officer reviews only exceptions, conflicts and low-confidence proposals
→ Officer previews and tests the journey
→ Officer publishes an immutable contract version
→ New resident sessions use that version
→ Later policy or procedure changes produce a controlled impact diff
```

The resident interface must remain a runtime projection of published service configuration, not a separately hard-coded journey.

---

## 2. Problem statement

### 2.1 Current user problem

An officer selecting **Edit resident experience** currently sees fields for:

- resident label;
- description;
- discoverability and featured status;
- intent examples;
- exclusion examples;
- questions and evidence;
- completion wording.

These fields are largely blank unless a published invocation contract already exists. The screen does not visibly use:

- the policy pack;
- accepted controls;
- policy analysis recommendations;
- ontology mappings;
- target decisions;
- the Procedure Canvas;
- connector capabilities;
- the selected case type;
- assurance configuration;
- existing resident demonstration content.

The officer is therefore asked to perform manual service-design synthesis that Autonomy is supposed to automate.

### 2.2 Architectural problem

The system currently has two partially disconnected paths:

```text
Train
→ policy-pack analysis
→ resident facts, controls, stages and connector requirements
→ displayed as recommendations

Procedures
→ resident experience editor
→ manually authored invocation contract
→ resident runtime
```

There is no governed compiler between the two paths.

A second disconnect exists in Procedure Invocation authoring. The existing modal is fixture-backed and selects from a static procedure registry, while the live resident runtime uses persisted `service_area_procedures` and `procedure_invocation_contracts`. The authoring surface must bind to the same durable contract used at runtime.

### 2.3 Consequences

- Officers repeat analysis already performed by Autonomy.
- Questionnaires can diverge from policy controls.
- Case-type mandatory fields can be omitted.
- Residents may be asked for information available from connected systems.
- Questions may exist without a clear decision or operational purpose.
- Changes to policy do not produce an intelligible resident-experience impact.
- The Damp and Mould showcase can appear more capable than the generic product authoring flow.
- The product promise of “train the service and derive the experience” is not fulfilled.

---

## 3. Product vision

> A procedure’s resident experience starts as an evidence-backed Autonomy proposal, not an empty form. The officer’s job is to review, refine and approve it.

Autonomy should make setting up a service feel like configuring a governed operating model, not manually building a form.

The product should establish as much as possible from existing configuration, including:

- what residents can ask for;
- how the service is described;
- likely intent and exclusion examples;
- what information is necessary;
- why each fact is necessary;
- whether information should be asked, retrieved, confirmed, derived or reviewed by a human;
- when in the journey the information is needed;
- which UI control best captures it;
- which assurance level is required;
- which facts populate the case;
- which decisions the procedure must make;
- what evidence is optional or mandatory;
- what the resident should see on completion;
- which parts of the draft remain uncertain.

The experience must be generic across housing, revenues and benefits, waste, planning, social care, central government services and regulated commercial domains.

---

## 4. Goals

### 4.1 Primary goals

1. Eliminate the blank-form starting point where sufficient governed context exists.
2. Generate a useful first draft of the complete resident capability and invocation contract.
3. Minimise the number of questions shown to residents.
4. Preserve policy provenance and human accountability.
5. Reuse semantic facts across policy, procedure, connectors, cases and resident channels.
6. Make missing prerequisites and conflicts obvious to officers.
7. Support controlled regeneration and impact review when upstream configuration changes.
8. Ensure published resident experiences are immutable, testable and auditable.
9. Make the generic product capable of reproducing the existing Damp and Mould reference journey from the same source material.
10. Unify Procedure Invocation authoring with persisted procedures and invocation contracts.

### 4.2 Secondary goals

- Generate initial assurance scenarios and conversation tests.
- Provide a clear readiness score without hiding unresolved risks.
- Reduce service setup time and specialist content-design effort.
- Improve consistency across web, SMS, WhatsApp and assisted-service channels.
- Create structured evidence for future journey optimisation.

---

## 5. Non-goals

This PRD does not:

- allow AI to publish a live resident experience without officer approval;
- allow AI to invent binding policy;
- replace the Procedure Canvas;
- make the resident front end call vendor APIs directly;
- permit a policy document to override a published case schema or connector contract;
- regenerate live contracts in place;
- promise statutory or service timescales that are not supported by published controls and executable procedure behaviour;
- require every service to use conversational AI;
- require all connector adapters to exist before an experience draft can be prepared;
- remove manual authoring for genuinely local, non-derivable content.

---

## 6. Users and jobs to be done

### 6.1 Service designer

**Job:** Turn policies, procedures and service standards into a coherent digital resident journey.

Needs to:

- understand what Autonomy has inferred;
- see why each question or route exists;
- change language without breaking policy logic;
- identify missing operational configuration;
- preview the journey across channels;
- compare changes before publication.

### 6.2 Policy or compliance owner

**Job:** Verify that the resident experience captures the facts and evidence needed to apply policy correctly.

Needs to:

- trace questions to approved controls and source passages;
- identify where low confidence or conflicting sources exist;
- ensure prohibited actions and review routes are preserved;
- approve policy-affecting changes.

### 6.3 Service owner

**Job:** Ensure the journey is operationally deliverable.

Needs to:

- confirm the procedure, case type, teams, connectors and notifications are configured;
- understand which information is asked versus retrieved;
- confirm completion wording reflects real service behaviour;
- publish and roll back safely.

### 6.4 Content designer

**Job:** Ensure resident-facing wording is clear, accessible and consistent.

Needs to:

- edit labels, descriptions, help text and completion content;
- preserve semantic meaning and policy purpose;
- compare desktop, mobile, SMS and assisted-service presentations;
- lock approved content against automatic replacement.

### 6.5 Caseworker or operational subject-matter expert

**Job:** Confirm that the journey captures enough information to act without creating unnecessary resident burden.

Needs to:

- see how answers populate the case;
- identify operational gaps;
- test common and exceptional scenarios;
- validate handoff and human-review conditions.

---

## 7. Product principles

### 7.1 Ask only what is unresolved

The resident should not be asked for a fact that can be obtained authoritatively, safely and in time from a connected system.

### 7.2 Every question must earn its place

Every resident-facing question must support at least one of:

- a target decision;
- an assurance requirement;
- a connector input;
- a mandatory case property;
- an evidence requirement;
- a required communication or accessibility need;
- an explicit operational action.

### 7.3 Semantic facts, not vendor fields

The resident experience captures canonical semantic facts. Procedure nodes map those facts to connector capabilities; connector adapters translate them to vendor-specific request and response shapes.

### 7.4 Policy proposes constraints, not complete interaction design

Policy determines obligations, prohibitions, decisions, material facts, evidence and timescales. The complete experience is assembled with procedure, case, connector, assurance, content and channel context.

### 7.5 Generate aggressively; publish conservatively

Autonomy should prepare as complete a draft as possible, but should never silently publish, resolve source conflicts or change live sessions.

### 7.6 Review exceptions, not every field

High-confidence, non-conflicting, non-sensitive proposals should be easy to accept together. Low-confidence, conflicting, legally material or privacy-sensitive items require explicit review.

### 7.7 Preserve officer decisions

Manual edits can be:

- accepted as the current generated recommendation;
- locked as local content;
- superseded deliberately;
- compared against later generated proposals.

Regeneration must not silently overwrite locked content.

### 7.8 One runtime truth

Resident discovery, Procedure Invocation, policy gates, case creation and resident completion must use the same persisted and published procedure contract.

---

## 8. Current-state capabilities to reuse

The implementation should build on the existing architecture rather than create a parallel authoring model.

### 8.1 Policy-pack analysis

The analysis already produces:

- `residentFacts`;
- `integrationRequirements`;
- `procedureStages`;
- `suggestedResidentExperience`;
- unresolved questions;
- source-linked proposed controls.

### 8.2 Approved policy controls and decision models

Approved controls already contain:

- statement type;
- target decisions;
- conditions;
- required facts;
- result;
- severity;
- violation behaviour;
- source references;
- rationale;
- accountable owner.

Published policy packs compile controls into a versioned decision model.

### 8.3 Procedure invocation contract

The current runtime contract supports:

- assurance level;
- facts and ordering;
- conditional requirements;
- UI action types and options;
- validation;
- optional/skippable evidence;
- target decisions;
- permitted tools;
- human-review conditions;
- case behaviour;
- review-before-submit;
- completion presentation.

Phase 1 should compile into this existing contract shape wherever possible.

### 8.4 Connector capability contracts

Connector capabilities already use canonical semantic input and output keys. These should drive Ask/Retrieve/Confirm decisions.

### 8.5 Case-type versions

Published case types provide:

- typed properties;
- required fields;
- status model;
- SLA model;
- layout;
- permissions;
- immutable versioning.

### 8.6 Resident runtime

The runtime already:

- loads a published procedure contract;
- progressively asks for missing facts;
- performs assurance;
- captures evidence;
- invokes the procedure;
- links or creates a case;
- returns completion information.

---

## 9. Target end-to-end officer experience

### 9.1 Entry from a new procedure

When an officer creates a procedure, Autonomy should immediately assess setup readiness.

The procedure page should show:

```text
Resident experience
Not yet published

Autonomy can prepare a first draft from:
✓ 4 governed sources
✓ 11 approved controls
✓ 6 target decisions
✓ Housing ontology
✓ Housing Hazard case type v3
✓ 3 connected read capabilities
△ Procedure has no notification action
```

Primary action:

**Prepare resident experience**

Secondary action:

**Start manually**

If all required inputs are available, Autonomy may prepare the draft automatically in the background and change the primary action to:

**Review generated experience**

### 9.2 Entry where no contract exists

Opening **Edit resident experience** must never show an unexplained blank form.

The screen shows one of four explicit states:

#### A. Draft ready

> Autonomy prepared a first draft from the procedure, policy pack, controls, case type and connected systems.

Show:

- generated questions;
- retrieved facts;
- derived facts;
- human-review items;
- conflicts;
- unresolved setup items.

#### B. Draft can be generated but analysis has not run

> The policy pack has not yet been analysed.

Actions:

- **Analyse and prepare draft**
- **Open policy pack**

#### C. Prerequisites missing

> Autonomy needs more context before it can prepare a reliable journey.

Checklist with direct actions:

- select or resolve policy context;
- approve controls;
- publish or select a case type;
- identify the procedure’s target decisions;
- configure identity assurance;
- connect optional systems.

The officer may continue manually, but the product must explain the limitation.

#### D. Existing published contract

Load the current contract and show whether upstream context has changed:

- **Up to date**
- **3 upstream changes available**
- **Policy changed; review required**
- **Case schema changed; publication blocked**

### 9.3 Draft preparation progress

Compilation may include asynchronous AI synthesis. The officer should see durable progress:

```text
Preparing resident experience

✓ Resolved procedure context
✓ Read 4 governed sources
✓ Matched 13 semantic facts
✓ Checked 3 connector capabilities
→ Writing resident-facing questions
○ Generating test scenarios
```

The officer can leave the screen. The compile run continues and can be resumed.

### 9.4 Review experience

The editor should open with a summary:

```text
Autonomy prepared this draft

12 questions shown to residents
4 facts retrieved from connected systems
3 facts derived from policy logic
1 item requires human review
2 setup gaps
0 policy conflicts
```

Primary actions:

- **Accept recommended**
- **Preview journey**
- **Review 2 issues**

---

## 10. Resident Experience editor information architecture

The existing single long form should evolve into a guided workspace.

### 10.1 Header

Show:

- procedure name and status;
- current published contract version;
- draft basis;
- policy pack and version;
- decision model version;
- case type and version;
- procedure Canvas version;
- compilation status;
- unsaved/manual changes;
- publish readiness.

Actions:

- Preview
- Test
- Compare changes
- Save draft
- Publish new version

### 10.2 Tab 1: Overview

Purpose: explain the generated service at a glance.

Content:

- resident label;
- description;
- discoverability;
- supported channels;
- intent examples;
- exclusion examples;
- service goal;
- expected completion;
- readiness summary;
- source summary;
- outstanding issues.

Generated values should be editable inline and show their source.

### 10.3 Tab 2: Journey

Purpose: show the actual sequence residents experience.

Display a visual ordered journey:

1. Immediate safety
2. Property or identity match
3. Problem scope
4. Household and vulnerability
5. Evidence
6. Contact and accessibility
7. Review
8. Submission and completion

Each step shows:

- questions;
- retrieved facts;
- decisions reached;
- conditional branches;
- assurance transitions;
- optional content;
- estimated resident effort.

The officer can reorder within safe boundaries. The system warns when reordering would delay a critical safety question or ask for sensitive data before suitable assurance.

### 10.4 Tab 3: Information plan

Purpose: show all facts, not only resident questions.

Group facts by acquisition strategy:

- Asked of resident
- Retrieved from systems
- Confirmed with resident
- Derived by Autonomy
- Supplied by staff
- Requires human review
- Written to case
- Not used

For every fact show:

- semantic key;
- resident label;
- value type;
- sensitivity;
- acquisition strategy;
- source capability or question;
- target decisions supported;
- case property mapping;
- required/optional conditions;
- assurance level;
- provenance;
- confidence;
- officer state: generated, accepted, edited, locked, rejected.

### 10.5 Tab 4: Policy and provenance

Purpose: make the experience governable.

Show:

- target decisions used by the procedure;
- approved controls affecting each decision;
- source passages;
- conflicts or unresolved questions;
- resident questions required by each control;
- controls that require no resident question because the fact is retrieved or derived;
- human-review conditions;
- consequences of removing a question or fact.

### 10.6 Tab 5: Completion

Purpose: configure what residents see after the procedure begins or creates a case.

Show:

- success title;
- introduction;
- case reference;
- priority or route label;
- next action;
- appointment or review status;
- next-update message;
- urgent-change contact;
- timeline blocks;
- channel-specific variants.

Completion content should be generated from real procedure and case behaviour, not only policy prose.

### 10.7 Tab 6: Preview

Preview the journey as:

- mobile web;
- desktop web;
- SMS;
- WhatsApp;
- assisted-service/call-centre script.

Allow scenario selection:

- standard route;
- emergency;
- vulnerability;
- insufficient evidence;
- identity failure;
- connector unavailable;
- human review;
- existing open case.

### 10.8 Tab 7: Tests and readiness

Show generated and manual scenarios with:

- expected questions;
- expected decisions;
- expected procedure route;
- expected case properties;
- expected completion;
- policy gates;
- pass/fail result.

Publication readiness should be based on deterministic gates, not a cosmetic percentage alone.

---

## 11. Source inputs and precedence

The compiler must resolve inputs in a predictable order.

### 11.1 Input sources

1. **Procedure identity and goal**
   - name;
   - key;
   - description;
   - procedure status;
   - service area;
   - intended outcome;
   - existing intent examples.

2. **Published or selected policy context**
   - policy pack;
   - source manifest;
   - approved controls;
   - decision model;
   - policy analysis blueprint;
   - unresolved questions.

3. **Procedure Canvas**
   - target Policy Gate decisions;
   - data source capabilities;
   - system update capabilities;
   - deterministic checks;
   - human-review nodes;
   - case nodes;
   - notification nodes;
   - outputs and completion condition.

4. **Case type**
   - published case-type version;
   - required and optional properties;
   - property types and validation;
   - status and SLA model;
   - case creation mode.

5. **Connectors**
   - available capabilities;
   - canonical inputs and outputs;
   - connected/configured status;
   - assurance and permission requirements;
   - freshness and reliability metadata where available.

6. **Ontology**
   - canonical semantic key;
   - synonyms;
   - type;
   - enumerations;
   - sensitivity;
   - display guidance;
   - domain relationships.

7. **Identity and assurance**
   - available assurance levels;
   - methods;
   - scopes;
   - expiry;
   - step-up rules.

8. **Service experience configuration**
   - organisation branding;
   - tone;
   - reading age;
   - accessibility requirements;
   - supported channels;
   - contact details;
   - language variants.

9. **Existing resident contract**
   - previously approved wording;
   - officer edits;
   - locked fields;
   - previous acquisition decisions;
   - runtime performance evidence.

### 11.2 Precedence rules

When inputs disagree:

1. Binding higher-authority policy controls outrank lower-authority guidance.
2. Approved controls outrank unapproved AI analysis proposals.
3. Published case-type constraints outrank generated field suggestions.
4. Connector capability contracts determine what can actually be retrieved.
5. Assurance policy determines when sensitive facts may be accessed.
6. Procedure Canvas determines executable sequencing and actions.
7. Locked officer content is preserved unless it conflicts with a binding or structural change.
8. Content-generation recommendations never override semantic meaning or legal requirements.
9. Conflicts that cannot be resolved deterministically block publication and require review.

---

## 12. Procedure context resolution

A service-level policy pack can govern many procedures. The compiler must not apply every control and resident fact to every procedure.

### 12.1 Context resolution inputs

The compiler identifies applicable context from:

- procedure name and description;
- explicitly selected target decisions;
- Policy Gate nodes on the Canvas;
- case type;
- procedure nodes and connector capabilities;
- intent examples;
- control applicability conditions;
- analysis-proposed procedure stages;
- officer inclusions/exclusions.

### 12.2 Explicit binding

Add a **Decision context** section to the procedure:

- governing policy pack;
- target decisions;
- evidence strategy;
- question strategy;
- confidence threshold;
- human-review policy.

Defaults may be proposed by Autonomy but require confirmation.

### 12.3 Evidence strategies

Support:

- **Minimum sufficient:** ask only enough to safely reach the next decision or action.
- **Comprehensive:** collect all material facts needed for downstream operation in one journey.
- **Progressive:** collect only what is needed now; gather later facts through updates or staff work.
- **Emergency-first:** establish immediate safety before normal assurance and case detail.

### 12.4 Question strategies

Support:

- highest decision value;
- safety-first;
- policy order;
- user-led;
- fixed operational order.

The default for public services should be **safety-first, then highest decision value**, constrained by assurance and accessibility.

---

## 13. Semantic fact graph

The compiler should construct a fact graph before generating questions.

### 13.1 Fact sources

Facts are gathered from:

- approved controls’ `required_facts`;
- policy analysis `residentFacts`;
- decision model facts;
- connector capability inputs and outputs;
- case-type properties;
- procedure node input/output mappings;
- assurance requirements;
- completion requirements;
- existing contract facts.

### 13.2 Normalisation

Each fact is mapped to a canonical ontology key.

The compiler must:

- merge synonyms;
- preserve aliases for migration;
- reject ambiguous mappings;
- detect type conflicts;
- merge compatible validation;
- retain all provenance;
- record which source introduced the fact.

Example:

```text
occupant.medical_condition
resident.medical_vulnerability
household.health_risk
→ resident.health_risk
```

If confidence is below the mapping threshold, the officer must choose or create the correct semantic key.

### 13.3 Fact dependency graph

Record:

- which decisions need the fact;
- which other facts can derive it;
- which connector capabilities can produce it;
- which case property receives it;
- whether it is needed before or after assurance;
- whether it is only needed on a specific branch;
- whether it is sensitive;
- whether it is resident-askable.

This graph drives acquisition and ordering.

---

## 14. Information acquisition strategy

Every fact receives one primary acquisition strategy.

### 14.1 Acquisition types

#### Ask

Use when:

- the resident is the authoritative or only reasonable source;
- the fact is material now;
- it is safe and appropriate to ask;
- no configured connector supplies it in time.

#### Retrieve

Use when:

- a configured connector provides an authoritative value;
- the required assurance and scopes can be met;
- the value is sufficiently fresh;
- no resident confirmation is needed.

#### Confirm

Use when:

- a connector provides a likely value but it may be stale, incomplete or sensitive;
- the resident should verify the matched property, contact preference or household context;
- confirmation itself is an assurance or consent step.

#### Derive

Use when:

- a deterministic rule or approved model can derive the value from existing facts;
- the derivation is auditable;
- asking the resident would be redundant.

Examples:

- policy route;
- urgency classification;
- statutory clock;
- evidence sufficiency;
- case priority.

#### Staff supplied

Use when:

- the fact can only be established through inspection, professional judgement or operational action.

#### Human review

Use when:

- sources conflict;
- confidence is below threshold;
- policy requires accountable judgement;
- the connector returns multiple ambiguous records;
- evidence is insufficient but action cannot safely stop.

#### Not required

Use when the fact does not contribute to an applicable decision, case requirement, action or resident outcome.

### 14.2 Acquisition scoring

For each fact, score possible methods against:

- authority;
- availability;
- freshness;
- assurance burden;
- resident effort;
- sensitivity;
- decision timing;
- connector reliability;
- cost;
- policy constraints.

The scoring must be explainable. A deterministic rules layer selects the strategy from the available candidates.

### 14.3 Connected versus potential capabilities

Distinguish:

- **Available now:** connector is configured and permitted.
- **Supported but not connected:** the catalogue has a capability but the service has not configured it.
- **No known capability:** resident or staff collection is required.

The draft may propose a future retrieve strategy but must compile the current live contract using what is actually available.

### 14.4 Failure strategy

For retrieved facts define:

- retry behaviour;
- resident fallback question;
- human-review fallback;
- whether the procedure can continue;
- whether cached data is permitted;
- resident-facing explanation.

---

## 15. Question and evidence generation

### 15.1 Generated question fields

For each Ask or Confirm fact, generate:

- semantic key;
- resident-facing label;
- help text;
- value type;
- UI action type;
- options;
- optional “other” route;
- required/optional status;
- skippable status;
- skip wording;
- stage;
- priority;
- `offeredWhen`;
- `requiredWhen`;
- validation;
- sensitivity;
- assurance requirement;
- rationale;
- source references;
- confidence;
- decision and case mappings.

### 15.2 UI component selection

Default mappings:

| Value type | Default control |
|---|---|
| boolean | yes/no cards |
| enum with ≤5 options | selectable cards/buttons |
| enum with >5 options | dropdown/search |
| multi-enum with ≤8 options | multi-select cards |
| multi-enum with >8 options | searchable multi-select |
| short text | text input |
| long narrative | textarea |
| date | date input |
| postcode | postcode input |
| address | address lookup/confirmation |
| attachment | file or camera upload |
| contact preference | channel selector |
| quantity | number input with unit |
| money | currency input |
| consent | explicit confirmation |

The officer can override presentation without changing the semantic fact type.

### 15.3 Options

Options may be sourced from:

- ontology enumeration;
- approved policy outcomes;
- case property enumeration;
- connector canonical values;
- generated content labels.

Stored values must remain stable. Editing resident labels must not change semantic stored values unless explicitly migrated.

### 15.4 Conditional questions

The compiler should derive conditions from:

- policy control conditions;
- procedure branches;
- case schema conditional requirements;
- evidence strategy;
- prior answers;
- connector results.

Example:

```json
{
  "fact": "evidence.photograph",
  "offeredWhen": {
    "not": {
      "fact": "hazard.immediate_risk",
      "operator": "equals",
      "value": "yes"
    }
  },
  "blocking": false,
  "skippable": true
}
```

### 15.5 Evidence

Evidence requests must specify:

- purpose;
- accepted types;
- size limits;
- optional/required status;
- conditions;
- privacy warning;
- retention and case linking;
- alternative route for residents unable to upload;
- whether AI analysis is performed;
- whether human verification is required.

Evidence should never block emergency action where policy says action must proceed without it.

---

## 16. Journey ordering and progressive resolution

### 16.1 Default ordering

1. Immediate safety and emergency triage
2. Minimum information needed to identify the service and applicable procedure
3. Property or identity assurance
4. High-decision-value scope questions
5. Vulnerability and household context
6. Retrieval and confirmation of system data
7. Supporting evidence
8. Contact, accessibility and communication preferences
9. Review before submission
10. Completion and next steps

### 16.2 Ordering constraints

The compiler must enforce:

- safety questions before non-critical administrative questions;
- no sensitive system read before required assurance;
- no duplicated question after successful retrieval;
- no evidence request before the resident understands why it is needed;
- no completion promise before the procedure outcome is known;
- no question whose answer cannot influence a decision, action or case record.

### 16.3 Highest-value next question

At runtime, the resident experience may select the next question dynamically when several facts remain unresolved.

Selection should consider:

- safety;
- decision impact;
- branch reduction;
- resident burden;
- sensitivity;
- likelihood of retrieval;
- procedure timing;
- conversational coherence.

The published contract determines the permitted fact set and constraints. The model may select among permitted questions; it may not invent new required facts.

### 16.4 Early completion

The runtime may stop asking questions when:

- a safe terminal route is reached;
- the remaining facts are non-blocking;
- downstream staff or connectors can collect the remaining information;
- an emergency or human-review route supersedes normal collection.

---

## 17. Intent, discovery and exclusions

Autonomy should propose:

- resident label;
- concise description;
- intent examples;
- exclusion examples;
- related procedures;
- disambiguation prompts;
- featured status;
- channel availability.

### 17.1 Intent generation inputs

Use:

- procedure goal;
- service taxonomy;
- policy language;
- known resident language in sources;
- ontology synonyms;
- existing conversation evidence, when available;
- related procedure boundaries.

### 17.2 Exclusions

Exclusion examples are especially important where adjacent procedures overlap.

For Damp and Mould:

- include reports of mould, condensation, persistent damp and water ingress;
- exclude a one-off plumbing emergency where a repairs procedure is more suitable, unless the procedure intentionally handles it;
- exclude general tenancy questions;
- route immediate life danger to emergency guidance.

### 17.3 Human review

Intent or exclusion proposals that change scope must be separately reviewable and source-linked.

---

## 18. Assurance, privacy and sensitive data

### 18.1 Assurance derivation

The compiler proposes `requiredAssurance` from:

- connector scopes;
- sensitive facts;
- case writes;
- policy controls;
- existing service assurance policy.

It should minimise assurance burden while preventing unauthorised access.

### 18.2 Stage assignment

Facts may be:

- `pre_assurance`: essential for immediate safety or selecting the correct assurance route;
- `post_assurance`: normal resident and service facts;
- `evidence`: attachments, contact and supporting information.

### 18.3 Sensitive facts

For each sensitive fact, show:

- why it is needed;
- who can see it;
- where it is stored;
- whether it can be retrieved;
- retention basis;
- alternative route;
- whether it affects an automated decision;
- whether human review is required.

### 18.4 Data minimisation

Publication must fail where the experience asks for sensitive information that has no applicable policy, decision, case or operational purpose.

---

## 19. Case-type integration

### 19.1 Case requirements

Where `caseBehaviour.mode` is `required` or `optional`, the compiler loads the selected published case-type version.

It reconciles:

- required case properties;
- facts already available from connectors;
- facts derived by policy;
- facts asked of residents;
- facts supplied later by staff;
- default values;
- field mappings.

### 19.2 Publication validation

Block publication if:

- a mandatory case property has no acquisition or derivation path;
- a contract fact maps to an incompatible case property type;
- an enum value cannot be translated;
- the selected case type is unpublished or retired;
- the procedure references a different case type from the contract.

### 19.3 Staff-only properties

Do not ask residents for staff-only fields such as:

- investigation conclusion;
- inspection outcome;
- works completion evidence;
- internal assignment;
- officer rationale.

Mark them as supplied later in the case lifecycle.

### 19.4 SLA and completion content

Case SLA rules may inform resident next-update wording only when the wording is supported by an approved control and operational workflow. Internal deadlines should not automatically become resident promises.

---

## 20. Procedure Canvas integration

### 20.1 Canvas analysis

The compiler inspects the published or selected Canvas version for:

- trigger;
- Policy Gates and target decisions;
- Capture/Clarify nodes;
- data reads;
- deterministic checks;
- AI analysis;
- routers and loops;
- human-review nodes;
- case reads/writes;
- system updates;
- notifications;
- completion and outcome nodes.

### 20.2 Fact lineage

For each node, determine:

- required inputs;
- possible outputs;
- whether inputs are available before invocation;
- whether outputs can satisfy resident facts;
- whether a resident answer is still required;
- whether the node creates a completion dependency.

### 20.3 Procedure Invocation node

Replace static `PROCEDURE_REGISTRY` selection with live persisted procedures.

The modal must:

- list service-area procedures;
- show the latest published invocation contract;
- show contract version and source versions;
- validate upstream available facts;
- identify missing blocking facts;
- show target decisions;
- show case behaviour;
- pin a contract version or explicitly use “latest published”;
- prevent selecting an unpublished or incompatible contract.

### 20.4 Canvas-to-experience feedback

When a Canvas change introduces a new required input or removes a connector output, the resident experience becomes stale and receives an impact proposal.

---

## 21. Completion generation

### 21.1 Inputs

Completion presentation is generated from:

- procedure completion condition;
- case creation behaviour;
- selected case type;
- policy route and priority labels;
- notification actions;
- appointment actions;
- human-review state;
- service contact configuration;
- approved timescale controls.

### 21.2 Generated blocks

Support:

- case reference;
- route/priority;
- next action;
- appointment;
- review status;
- next update;
- timeline;
- documents;
- urgent-change contact.

### 21.3 Safety rules

The compiler must not:

- promise an appointment when the procedure only creates a request;
- state that a case was opened when case creation is optional or failed;
- promise a statutory timescale without a matched rule and executable SLA;
- hide human review where it materially delays action;
- expose internal risk labels without resident-safe wording.

### 21.4 Channel variants

Generate concise variants for SMS and WhatsApp while preserving:

- case reference;
- essential next action;
- expected next update;
- urgent contact route.

---

## 22. Generated draft states and officer controls

Each generated element has a lifecycle state:

- proposed;
- accepted;
- edited;
- locked;
- rejected;
- superseded;
- conflicted;
- invalid.

### 22.1 Accept

Accept the generated item without changing it.

### 22.2 Edit

Change resident wording, options, ordering or acquisition strategy. The system validates structural compatibility.

### 22.3 Lock

Preserve an officer-approved local decision during future regeneration. A lock can cover:

- wording only;
- ordering;
- acquisition strategy;
- full item.

Binding upstream changes may still require the lock to be reviewed.

### 22.4 Reject

Remove a proposal. The officer must provide a rationale when the fact supports:

- a binding control;
- a mandatory case property;
- a safety decision;
- a sensitive-data safeguard.

### 22.5 Restore

Restore the latest generated recommendation or previous published value.

### 22.6 Bulk review

Allow bulk acceptance only for items that are:

- high confidence;
- non-conflicting;
- not legally critical;
- type-compatible;
- not privacy-sensitive;
- not dependent on missing connectors.

---

## 23. Provenance and explanation

Every generated item should answer:

- Where did this come from?
- Why is it needed?
- What decision uses it?
- Can it be retrieved instead?
- What happens if it is removed?
- How confident is Autonomy?
- Who approved it?

Example question card:

```text
Does anyone in the home have asthma, COPD or another condition
made worse by damp?

Semantic fact
resident.health_risk

Acquisition
Ask resident

Used by
vulnerability.adjustment
inspection.route

Case mapping
household.health_risk

Sources
Local Damp and Mould Policy §4.2
Approved control HAZ-017

Confidence
94%

Status
Generated, not yet accepted
```

The system must distinguish:

- exact source requirement;
- inference from multiple sources;
- content-design wording;
- local officer decision.

---

## 24. Compilation architecture

### 24.1 High-level architecture

```text
Procedure and service context
        +
Policy analysis and approved controls
        +
Published decision model
        +
Ontology
        +
Case-type version
        +
Canvas graph
        +
Connector capabilities
        +
Assurance and service settings
        +
Previous contract and locks
        ↓
Context resolver
        ↓
Semantic fact graph
        ↓
Acquisition planner
        ↓
Journey planner
        ↓
AI content synthesis
        ↓
Deterministic validator and normaliser
        ↓
Resident Experience draft
        ↓
Officer review
        ↓
Tests and release gates
        ↓
Published immutable invocation contract
```

### 24.2 AI responsibilities

AI may:

- map source-supported facts to ontology candidates;
- propose resident wording and help text;
- propose intent and exclusion examples;
- propose grouping and content order within constraints;
- summarise provenance;
- identify likely duplication and conflicts;
- suggest scenarios.

AI may not:

- create binding controls;
- override approved controls;
- silently resolve a source conflict;
- invent connector capabilities;
- invent case properties;
- publish a contract;
- create unsupported statutory promises;
- remove a required fact without review.

### 24.3 Deterministic responsibilities

Deterministic code must:

- resolve active versions;
- select applicable controls;
- build fact dependencies;
- validate semantic keys and types;
- classify connector availability;
- enforce assurance constraints;
- map to case properties;
- compile conditions;
- calculate readiness;
- preserve locks;
- produce immutable hashes;
- publish versions atomically.

### 24.4 Two-stage compilation

#### Stage A: Design proposal

May use asynchronous model calls to generate:

- wording;
- intents;
- exclusions;
- question groupings;
- resident-safe explanations;
- suggested completion content.

#### Stage B: Contract compilation

Must be deterministic and produce:

- validated fact definitions;
- interaction plan;
- target decisions;
- permitted tools;
- case behaviour;
- review configuration;
- completion presentation;
- provenance manifest;
- source version pins.

---

## 25. Data model

Names are proposed and should be aligned with repository conventions.

### 25.1 `resident_experience_compile_runs`

Stores one durable compilation attempt.

Suggested fields:

- `id`
- `organization_id`
- `service_area_id`
- `service_area_procedure_id`
- `status`: queued, resolving, synthesising, validating, completed, failed, superseded
- `trigger`: initial, manual_regenerate, policy_change, canvas_change, case_change, connector_change
- `input_manifest`
- `input_hash`
- `model_provider`
- `model_name`
- `prompt_version`
- `progress`
- `diagnostics`
- `warnings`
- `error_message`
- `created_by`
- `created_at`
- `completed_at`

### 25.2 `resident_experience_drafts`

Stores the current reviewable draft separate from the live contract.

Suggested fields:

- `id`
- `organization_id`
- `service_area_procedure_id`
- `compile_run_id`
- `base_contract_id`
- `base_contract_version`
- `status`: draft, review, ready, published, superseded
- `manifest`
- `contract`
- `information_plan`
- `provenance`
- `readiness_report`
- `change_summary`
- `draft_hash`
- `created_by`
- `updated_by`
- timestamps

Only one active draft per procedure should normally exist.

### 25.3 `resident_experience_item_reviews`

Stores officer decisions at element level.

Suggested fields:

- `id`
- `draft_id`
- `item_kind`: presentation, fact, intent, exclusion, completion, condition, acquisition
- `item_key`
- `proposal`
- `review_state`
- `overrides`
- `lock_scope`
- `rationale`
- `reviewed_by`
- `reviewed_at`

### 25.4 `procedure_policy_contexts`

Stores explicit procedure-level policy context.

Suggested fields:

- `service_area_procedure_id`
- `policy_pack_id`
- `target_decisions`
- `evidence_strategy`
- `question_strategy`
- `minimum_confidence`
- `human_review_policy`
- `created_by`
- `updated_by`

### 25.5 Published contract provenance

Extend `procedure_invocation_contracts` metadata or add a related manifest table with:

- policy pack ID/version/hash;
- decision model ID/version/hash;
- Canvas definition ID/version/hash;
- case type/version/hash;
- connector capability manifest/hash;
- ontology version/hash;
- assurance policy IDs/versions;
- compile run ID;
- source analysis run ID;
- officer approvals;
- contract hash.

### 25.6 Contract evolution

#### Phase 1

Compile into current schema version 2 and store authoring-only acquisition/provenance metadata in the draft and manifest.

#### Phase 2

Introduce contract schema version 3 where runtime needs explicit acquisition behaviour:

```ts
interface RuntimeContractFactV3 extends RuntimeContractFact {
  acquisition?: {
    mode: 'ask' | 'retrieve' | 'confirm' | 'derive' | 'staff' | 'human_review';
    capabilityId?: string;
    fallback?: 'ask' | 'human_review' | 'continue_without';
    freshnessSeconds?: number;
  };
  decisionUses?: string[];
  caseMappings?: Array<{ caseTypeKey: string; propertyKey: string }>;
  provenanceRefs?: string[];
}
```

The runtime must continue to normalise versions 1 and 2.

---

## 26. Proposed APIs and functions

Exact names may change, but responsibilities should remain distinct.

### 26.1 Readiness and context

`get_procedure_experience_context(p_procedure_id, p_user_id)`

Returns:

- procedure;
- policy context;
- controls and decisions;
- Canvas summary;
- case type;
- connector capabilities;
- assurance;
- current contract;
- current draft;
- readiness gaps.

### 26.2 Start compilation

`start_resident_experience_compile(p_procedure_id, p_user_id, p_force boolean)`

Creates/reuses a compile run and starts asynchronous synthesis where required.

### 26.3 Deterministic context assembly

`build_resident_experience_context(p_procedure_id, p_user_id)`

Produces the version-pinned input manifest and fact graph.

### 26.4 Complete draft compilation

`compile_resident_experience_draft(p_compile_run_id)`

Normalises model output, applies acquisition rules, validates mappings and writes the draft.

### 26.5 Load editor

`get_procedure_resident_experience_editor(p_procedure_id, p_user_id)`

Returns:

- current published contract;
- active draft;
- compile status;
- provenance;
- readiness;
- upstream impact.

This supersedes or extends `get_procedure_resident_experience`.

### 26.6 Save draft review

`save_resident_experience_draft(p_draft_id, p_user_id, p_patch, p_item_reviews)`

Validates and persists officer edits without publishing.

### 26.7 Validate

`validate_resident_experience_draft(p_draft_id, p_user_id)`

Returns deterministic errors, warnings and generated tests.

### 26.8 Publish

`publish_procedure_resident_experience_v2(p_draft_id, p_user_id)`

Atomically:

- validates readiness;
- retires the previous published contract;
- inserts the next immutable version;
- writes provenance and approval;
- marks the draft published;
- emits an audit and release event.

### 26.9 Change impact

`get_resident_experience_change_impact(p_procedure_id, p_user_id)`

Compares the published contract with current upstream versions.

### 26.10 Regeneration

`regenerate_resident_experience_draft(p_procedure_id, p_user_id, p_scope)`

Scopes:

- all;
- policy only;
- questions only;
- completion only;
- intents only;
- connector acquisition only;
- case mappings only.

---

## 27. Change management and regeneration

### 27.1 Upstream changes

A draft may be triggered by:

- policy source added, replaced, expired or reprioritised;
- control added, changed, approved or retired;
- policy pack published;
- target decision changed;
- Canvas node added or removed;
- connector configured or disconnected;
- case type version published;
- assurance policy changed;
- ontology updated;
- service tone or channel changed.

### 27.2 Impact classification

Classify changes as:

- **Presentation only:** wording or display can change without operational impact.
- **Data capture:** resident facts or validation change.
- **Decision impact:** policy route or required evidence changes.
- **Operational impact:** connector, case, notification or human-review behaviour changes.
- **Breaking:** existing contract cannot satisfy the new published configuration.
- **Safety critical:** emergency, vulnerability, legal deadline or prohibited action affected.

### 27.3 Officer-facing diff

Show:

```text
Policy pack v3 → v4

Added
- Ask about active water ingress before property matching.
  Reason: new emergency control HAZ-024.

Changed
- Photograph is optional on urgent routes.
  Reason: evidence must not delay action.

Removed
- Number of affected rooms no longer blocks emergency routing.

Acquisition change
- Previous repair history will now be retrieved from NEC Housing instead of asked.

Unchanged and locked
- Resident-facing wording for health vulnerability.
```

### 27.4 Session behaviour

- Existing resident sessions remain pinned to the contract version with which they started.
- New sessions use the latest published version.
- A breaking safety correction may support an explicit session migration policy, but must never occur silently.
- Audit must record contract, policy, model, procedure and case versions used.

---

## 28. Validation and publication gates

### 28.1 Blocking validation

Publication is blocked if:

- no procedure exists;
- no live/publishable Canvas definition exists;
- required policy context cannot be resolved;
- a required target decision has no approved control/model;
- a mandatory fact has no acquisition path;
- a fact type conflicts with ontology or case schema;
- a sensitive read lacks assurance;
- a required connector capability is unavailable with no fallback;
- a mandatory case property is unmapped;
- a binding source conflict is unresolved;
- completion content contains an unsupported promise;
- generated conditions reference unknown facts;
- stored option values are duplicated or invalid;
- no human-review route exists where required;
- tests for safety-critical routes fail.

### 28.2 Warnings

Warnings may include:

- unconnected optional connector could reduce resident burden;
- question wording is above target reading age;
- a question is optional but high value;
- SMS journey may exceed recommended length;
- completion wording is generic;
- no exclusion examples exist;
- no alternative route for evidence upload;
- existing locked content differs from new recommendation.

### 28.3 Readiness categories

Show explicit categories rather than one opaque score:

- Policy ready
- Data ready
- Procedure ready
- Case ready
- Connector ready
- Content ready
- Assurance ready
- Tests ready

A headline can summarise, but each category must expose its evidence.

---

## 29. Generated tests and assurance

### 29.1 Scenario generation

Generate scenarios from:

- each decision outcome;
- each critical control;
- each human-review condition;
- each required/optional fact branch;
- each connector fallback;
- each case-creation mode;
- each assurance level;
- known policy edge cases.

### 29.2 Test assertions

Each scenario asserts:

- discovered procedure;
- questions asked and not asked;
- assurance sequence;
- connector calls;
- facts captured;
- decisions;
- human-review route;
- case properties;
- case creation;
- resident completion;
- audit/provenance.

### 29.3 Damp and Mould reference scenarios

At minimum:

1. Immediate medical emergency.
2. Water near electrics or dangerous ceiling.
3. Widespread mould with a child and asthma.
4. Small patch, no vulnerability.
5. Previous report found through repair history.
6. Photograph unavailable.
7. Identity/property match fails.
8. Connector unavailable; safe fallback.
9. Ambiguous risk requiring officer review.
10. Existing open hazard case.
11. Resident changes answer at review.
12. Case creation fails after successful capture.

### 29.4 Release gate

Safety-critical procedures cannot publish until all mandatory scenarios pass.

---

## 30. Damp and Mould reference benchmark

The compiler should be evaluated against the existing manually authored reference contract.

Given:

- Awaab’s Law and local policy sources;
- accepted hazard controls;
- Housing ontology;
- Housing Hazard case type;
- tenancy/property and repair-history capabilities;
- Autonomy case creation;
- service assurance policy;

the generated draft should propose, where supported:

### Presentation

- Label: Report damp or mould
- Description explaining location, affected people and optional photograph
- Discoverable and featured
- representative intent and exclusion examples

### Safety

- urgent medical help;
- immediate danger such as water near electrics or dangerous ceiling;
- emergency-first ordering before property match where justified.

### Scope

- affected rooms;
- extent;
- previous reports or treatment;
- active water ingress where supported.

### Household risk

- health conditions made worse by damp;
- children;
- other vulnerability facts supported by controls.

### Evidence and contact

- optional photograph with safe skip;
- contact preference;
- accessibility/contact needs.

### Procedure and case

- target decisions for scope, emergency, urgency, vulnerability adjustment, statutory clock and inspection route;
- required case creation using the Housing Hazard case type;
- transcript/evidence linking;
- resident-visible case reference.

### Completion

- submitted confirmation;
- safe route/priority label;
- truthful next action;
- next-update channel;
- review status where applicable.

The benchmark is not exact wording equivalence. It is semantic and operational coverage with equal or lower resident burden.

---

## 31. Edge cases

### 31.1 No policy pack

Allow manual authoring, clearly mark the journey as not policy-compiled, and block policy-dependent claims.

### 31.2 Policy pack exists but no approved controls

Show analysis proposals but do not treat them as executable requirements. Prompt the officer to review controls.

### 31.3 Multiple policy packs

Require explicit precedence or applicability. Do not merge silently.

### 31.4 No case type

Support stateless or external-system-only procedures. Do not force case creation.

### 31.5 Case type changes after publication

Keep existing sessions and cases pinned. Generate an impact draft for new sessions.

### 31.6 Connector supported but disconnected

Ask or use a human fallback in the current contract; show the future burden reduction if connected.

### 31.7 Connector returns conflicting information

Confirm with the resident or route to human review according to sensitivity and policy.

### 31.8 Resident does not know

Where possible provide:

- “I’m not sure”;
- skip;
- evidence later;
- human review;
- alternative contact route.

### 31.9 Shared facts across multiple procedures

Reuse session facts where assurance, consent, freshness and purpose permit. Do not re-ask.

### 31.10 Mid-session policy publication

Continue with the pinned contract and policy model. New sessions use the new version.

### 31.11 Source analysis low confidence

Keep the proposal visible but excluded from bulk acceptance. Require officer action.

### 31.12 Locked content conflicts with binding change

Mark the lock as invalidated and require review. Never silently preserve unsafe content.

### 31.13 Channel cannot support a control

For example, SMS cannot accept an attachment directly. Provide a secure link, alternative channel or staff route.

### 31.14 Very large procedures

Use progressive sections, search, filters and dependency-based generation. Do not render hundreds of questions at once.

### 31.15 Broad council services

The architecture must support hundreds or thousands of intents without presenting them as buttons. Discovery uses intent classification and progressive disambiguation.

---

## 32. Accessibility and content design

### 32.1 Requirements

Generated content must support:

- plain English;
- organisation-configured reading age;
- WCAG-compliant controls;
- keyboard and screen-reader use;
- mobile-first layouts;
- clear error recovery;
- non-judgemental wording;
- alternative channels;
- avoidance of unnecessary acronyms;
- translated variants where configured.

### 32.2 Content checks

Flag:

- long or compound questions;
- double negatives;
- undefined policy language;
- internal system terms;
- judgemental wording;
- unclear time promises;
- hidden consequences;
- options that overlap;
- missing “other” or “not sure” where appropriate.

### 32.3 Officer edits

Content edits must preserve:

- semantic key;
- stored option value;
- decision meaning;
- required/optional logic;
- source provenance.

---

## 33. Security, governance and audit

### 33.1 Permissions

Suggested permissions:

- view generated draft;
- edit resident content;
- change acquisition strategy;
- approve policy-affecting items;
- publish contract;
- manage locks;
- resolve conflicts.

### 33.2 Separation of duties

For high-risk services, the person who edits may not be the sole publisher. Policy-affecting changes can require policy-owner approval.

### 33.3 Audit events

Record:

- compile requested;
- inputs resolved;
- model used;
- proposals generated;
- item accepted/edited/rejected/locked;
- conflict resolved;
- test run;
- publication;
- rollback;
- session version used.

### 33.4 Provenance retention

Published contracts retain enough source metadata to explain why a question existed even after upstream sources are retired.

---

## 34. Observability and optimisation

### 34.1 Authoring metrics

Measure:

- time from procedure creation to first draft;
- time from draft to publish;
- percentage of items accepted unchanged;
- manual items added;
- conflicts;
- missing prerequisites;
- generation failures;
- number of resident questions avoided through connectors.

### 34.2 Runtime metrics

Per contract and fact:

- question shown;
- completion rate;
- abandonment;
- “not sure” and skip rate;
- validation errors;
- repeated clarification;
- time to answer;
- connector retrieval success;
- human-review rate;
- case completeness;
- downstream officer amendments.

### 34.3 Improvement proposals

Future optimisation may propose:

- retrieve instead of ask;
- reorder a question;
- improve wording;
- remove a low-value question;
- add an exclusion example;
- strengthen a fallback;
- change a UI control.

Every proposal must be evidence-linked and officer-approved.

---

## 35. Performance and reliability

### 35.1 Authoring

- Context resolution target: <3 seconds for normal procedures.
- Durable compile run created immediately.
- AI synthesis may continue asynchronously.
- Completed draft should usually be available within 60 seconds.
- Reuse a completed compile run where the input hash is unchanged.
- Partial diagnostics must survive failures.

### 35.2 Runtime

- No model call is required merely to determine required facts or validate a contract.
- Published contract loading remains deterministic.
- Dynamic next-question selection must have a deterministic fallback.
- Connector failure must not lose captured resident information.
- Every write remains idempotent.

---

## 36. Migration and compatibility

### 36.1 Database migrations

Likely additive migrations:

1. procedure policy context;
2. resident experience compile runs;
3. resident experience drafts and item reviews;
4. contract provenance/version pins;
5. editor and publication RPCs;
6. optional schema version 3 support.

### 36.2 Existing contracts

- Existing version 1 and 2 contracts remain valid.
- An officer can import an existing contract as the base draft.
- Existing questions are treated as officer-approved.
- Regeneration produces a diff, not replacement.
- The Camden bootstrap contract remains a reference fixture until the generic compiler reproduces it.

### 36.3 Existing editor

The current editor can be incrementally upgraded:

1. add readiness and draft generation;
2. prepopulate existing fields;
3. add provenance and acquisition views;
4. add change diff and tests;
5. replace static Procedure Invocation registry.

---

## 37. Delivery plan

### Phase 0: Runtime repair dependency

Before this PRD is implemented, deploy and verify the current policy runtime functions and migrations so Policy Gate decisions and active models are available.

### Phase 1: Evidence-backed starter draft

Objective: no blank screen where policy analysis exists.

Deliver:

- procedure-to-policy context resolution;
- load latest completed policy analysis;
- map `residentFacts` to editable contract facts;
- use `suggestedResidentExperience` for label, description, intents, exclusions and completion draft;
- map approved control required facts;
- show source and confidence;
- create a durable draft;
- publish through existing immutable contract function;
- preserve current runtime schema version 2.

### Phase 2: Procedure, case and connector intelligence

Deliver:

- Canvas input/output analysis;
- case-type property reconciliation;
- connector-aware Ask/Retrieve/Confirm planning;
- assurance derivation;
- mandatory field completeness;
- live Procedure Invocation selection;
- information-plan UI;
- deterministic readiness gates.

### Phase 3: Controlled change and assurance

Deliver:

- upstream version manifests;
- regeneration and impact diffs;
- locks and item review history;
- generated tests;
- release gating;
- channel previews;
- safe rollback.

### Phase 4: Adaptive and self-improving experience

Deliver:

- dynamic highest-value next question;
- runtime performance evidence;
- evidence-linked optimisation proposals;
- controlled experiments;
- multi-language generation and review;
- cross-procedure session fact reuse.

---

## 38. Detailed acceptance criteria

### 38.1 Initial draft

- Given a procedure with a completed policy analysis, opening Resident Experience does not display an empty form.
- The officer sees a generated draft or an explicit prerequisite checklist.
- Draft generation uses the procedure’s applicable policy context, not every service control.
- Every proposed question has a semantic key and reason.
- Every generated item has provenance and confidence.
- No proposal is live until published.

### 38.2 Policy controls

- Required facts from applicable approved controls appear in the fact graph.
- Controls with target decisions unrelated to the procedure are excluded.
- A question supporting a binding control cannot be removed without a review rationale.
- Source conflicts block bulk acceptance and, where material, publication.

### 38.3 Connectors

- A configured authoritative connector output is not asked again unless confirmation is required.
- An unconnected supported capability is shown as an optimisation opportunity.
- Connector failure has a configured fallback.
- Resident experience facts remain vendor-neutral.

### 38.4 Case type

- Required case properties have an acquisition, derivation or staff-supplied path.
- Type mismatches block publication.
- Staff-only properties are not added as resident questions.
- Case reference and completion behaviour reflect actual case creation.

### 38.5 Procedure

- Policy Gate decisions are reflected in target decisions.
- Required Canvas inputs are represented.
- Removed connector outputs generate an impact warning.
- Procedure Invocation selects a persisted procedure and contract rather than a static fixture.

### 38.6 Officer review

- Officers can accept, edit, reject and lock proposals.
- Locked items survive regeneration unless invalidated by a binding change.
- Bulk acceptance excludes conflicts, critical low-confidence items and structural errors.
- The officer can compare generated, current draft and published values.

### 38.7 Publication

- Publication creates a new immutable contract version.
- Previous published versions are retired, not overwritten.
- New sessions use the new version.
- Existing sessions remain pinned.
- Publication records all upstream version pins and approvals.
- Failed publication does not retire the current live contract.

### 38.8 Damp and Mould

- The generic compiler produces the material safety, scope, vulnerability, evidence, contact, case and completion elements of the reference flow.
- Emergency questions appear before normal property assurance where policy requires.
- Photograph upload is optional where evidence must not delay action.
- The created case contains required resident-supplied, retrieved and derived values.
- The resident receives a real case reference and truthful next action.

---

## 39. Engineering implementation checklist

### Backend

- [ ] Add procedure policy-context persistence.
- [ ] Add compile-run persistence and idempotent input hashing.
- [ ] Build context resolver.
- [ ] Build semantic fact graph and ontology mapper.
- [ ] Build deterministic acquisition planner.
- [ ] Add AI synthesis prompt and strict output schema.
- [ ] Add normalisation and provenance validation.
- [ ] Add draft persistence and item review model.
- [ ] Add readiness validator.
- [ ] Extend publication to include source manifests and approvals.
- [ ] Add change-impact comparison.
- [ ] Add generated scenario persistence.
- [ ] Add audit events.
- [ ] Add RLS/security-definer RPCs consistent with Clerk identity propagation.

### Frontend

- [ ] Replace blank initial state with readiness/generation states.
- [ ] Add generated-draft summary.
- [ ] Add Overview, Journey, Information Plan, Policy, Completion, Preview and Tests tabs.
- [ ] Add per-item provenance and rationale.
- [ ] Add Ask/Retrieve/Confirm/Derive/Human controls.
- [ ] Add conflict and missing-prerequisite navigation.
- [ ] Add bulk acceptance.
- [ ] Add locks and restore actions.
- [ ] Add before/after diff.
- [ ] Add publish readiness and blocking errors.
- [ ] Add responsive mobile authoring.
- [ ] Replace static Procedure Invocation registry.

### Runtime

- [ ] Preserve v1/v2 contract compatibility.
- [ ] Add optional v3 acquisition behaviour.
- [ ] Resolve retrieved facts without duplicate questions.
- [ ] Support deterministic fallback on connector failure.
- [ ] Record fact acquisition source.
- [ ] Pin contract and upstream versions on session/execution.
- [ ] Return resident-safe completion derived from actual execution/case state.

### Tests

- [ ] Unit tests for fact normalisation.
- [ ] Unit tests for acquisition strategy.
- [ ] Unit tests for condition compilation.
- [ ] Database tests for draft/version lifecycle.
- [ ] RLS and organisation-boundary tests.
- [ ] Contract backward-compatibility tests.
- [ ] Damp and Mould golden-path tests.
- [ ] Connector fallback tests.
- [ ] Case mapping tests.
- [ ] Accessibility tests.
- [ ] Mobile editor tests.
- [ ] Publication atomicity tests.

---

## 40. Definition of done

This capability is complete when an officer can:

1. create or select a procedure;
2. see the applicable policy, controls, case type, connectors and assurance context resolved automatically;
3. open Resident Experience and receive a substantial evidence-backed draft;
4. understand why every question, retrieval, derivation and human-review route exists;
5. make content and operational refinements without breaking semantic or policy integrity;
6. preview and test normal and exceptional routes;
7. publish an immutable version;
8. run a resident journey that uses the published contract;
9. create a correctly populated case;
10. inspect the exact policy, procedure, contract, connector and case versions used;
11. receive a controlled diff when upstream configuration changes.

The decisive product test is:

> A knowledgeable housing officer should be able to upload and approve the relevant policies, configure a Damp and Mould procedure and Housing Hazard case type, review an Autonomy-generated resident journey, and publish a compelling end-to-end experience without manually recreating the policy as a questionnaire.
