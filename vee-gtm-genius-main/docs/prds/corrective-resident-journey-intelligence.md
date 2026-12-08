# PRD: Corrective Resident Journey Intelligence

**Status:** Implementation-ready

**Owner:** Autonomous Public Services

**Date:** 28 July 2026

## 1. Executive summary

The first implementation of Policy-compiled Resident Experience successfully connected governed policy, controls, procedures, case types, immutable contracts and the live resident runtime. It proved that a discoverable procedure can be published, invoked, reviewed, submitted and linked to an execution.

It did not yet produce an acceptable resident journey.

The current compiler forms a broad union of candidate facts and then defaults unresolved facts to individual resident questions. This allows technical case fields, weak semantic identifiers and staff-generated outcomes to leak into the resident experience. It also relies on key-name heuristics for safety and evidence classification, uses generic labels where resident wording is missing, and projects most values through a text input regardless of their declared type.

This corrective product increment replaces that approach with a three-part architecture:

1. a deterministic minimum-sufficient evidence planner;
2. an AI Resident Journey Designer constrained by the evidence plan and governed sources;
3. a deterministic publication validator and typed conversational component runtime.

The target experience is that an officer configures a procedure, policy pack, controls, Canvas and case type, selects **Prepare Resident Experience**, and receives a coherent, plain-English, safety-first journey requiring review rather than reconstruction.

## 2. Problem statement

The live Damp and Mould QA journey demonstrated the following defects:

- the procedure was discoverable and executable, but the generated questions were not coherent;
- labels such as “Responsibility”, “Type”, “Arrangement”, “Content” and “Unsuitable” were shown without useful context;
- technical and operational fields such as investigation completion date were presented to a resident;
- immediate safety and evidence stages were empty despite emergency and hazard-routing decisions;
- identity facts captured during property assurance were asked again under different or invalid semantic keys;
- dates were rendered as text inputs and were later displayed as photograph attachments because display logic inferred attachments from a slash in a string;
- every submitted action appeared in the transcript as “Information submitted”, removing context and confidence;
- the review card’s “Change answers” control did not change an answer;
- one-character keys such as `a`, `b` and `f` passed validation;
- the AI model analysed policy sources, but no AI model designed the procedure-specific resident journey;
- the semantic key was exposed as a primary officer-facing field despite being a technical mapping primitive.

These defects create material product risk. A technically governed journey can still be unusable, burdensome or unsafe. A resident-facing contract must therefore satisfy both governance correctness and service-design quality.

## 3. Product outcome

Autonomy must produce a journey that:

- asks only information required to make a relevant decision, fulfil the procedure, communicate with the resident or create the minimum operational record;
- asks urgent safety questions before normal assurance where delay may be harmful;
- obtains information from systems, policy logic or staff rather than asking the resident where possible;
- uses questions a resident can understand and reasonably answer;
- groups related information to reduce conversational friction;
- uses the correct component and validation for every value type;
- explains why sensitive or unusual information is needed;
- avoids asking for information already verified, captured or retrieved;
- supports conditional branches and “not sure” routes;
- echoes useful, privacy-aware answer summaries;
- permits individual answers to be changed before submission;
- remains fully traceable to policy, controls, decisions, procedure logic, case schema and model/prompt versions;
- cannot be published when structural, safety or usability gates fail.

## 4. Product principles

### 4.1 Minimum sufficient evidence

The resident journey is not a projection of every available field. It is the minimum set of unresolved facts needed for the next material decision or action.

### 4.2 Decision-first, not schema-first

Case schemas define what an operational record may contain. They do not automatically define what a resident must be asked. Case fields may be populated by connectors, decisions, workflow outputs, staff activity or later investigation.

### 4.3 Safety before administration

Where the procedure can determine emergency, urgent or safeguarding routes, the information required to detect those routes is gathered before ordinary identity and administrative questions unless the policy explicitly requires otherwise.

### 4.4 Ask only what the resident can know

Investigation conclusions, responsibility determinations, completion dates, officer assignments, inspection findings and other professional outcomes are staff-supplied, derived or human-reviewed by default.

### 4.5 AI writes the journey; deterministic logic governs it

AI is used for service design, plain-English wording, grouping, branching and component selection. It cannot invent policy obligations, target decisions, facts or case requirements. Deterministic validators enforce the allowed evidence set and publication rules.

### 4.6 Human refinement, not blank-page authoring

Officers should review exceptions, low-confidence proposals and unresolved questions. They should not translate policies into a form manually.

### 4.7 Technical identifiers remain technical

Semantic keys are essential to runtime interoperability but should normally appear only in an Advanced or Technical details disclosure.

## 5. Corrected architecture

```text
Procedure purpose and Canvas
        +
Published policy pack and approved controls
        +
Executable target decisions
        +
Policy-analysis blueprint and provenance
        +
Ontology and aliases
        +
Case-type schema
        +
Connector capabilities and assurance policy
        ↓
Deterministic minimum-sufficient evidence plan
        ↓
AI Resident Journey Designer
        ↓
Deterministic normalisation and publication validator
        ↓
Officer review workspace
        ↓
Typed preview and generated test scenarios
        ↓
Immutable published invocation contract
        ↓
Live resident runtime with editable answers and audit history
```

## 6. Deterministic evidence planner

### 6.1 Inputs

The planner consumes:

- procedure key, name, purpose, description and status;
- Canvas nodes, mappings, target decisions and versions;
- selected policy pack and decision model;
- approved controls applicable to the procedure’s target decisions;
- policy analysis resident facts, integration requirements and stages;
- current published contract and locked officer edits;
- published case type and property metadata;
- connected-system input/output capabilities;
- assurance requirements and facts acquired through assurance;
- ontology aliases and canonical semantic keys.

### 6.2 Candidate facts

Candidate facts may be introduced only by:

- an approved control required for an applicable target decision;
- a fact in the executable decision model used by an applicable target decision;
- an analysed resident fact explicitly linked to an applicable target decision;
- a connector input required to invoke a configured capability;
- an existing officer-accepted or locked contract fact;
- a case property already mapped to one of the above facts;
- an explicit officer-authored addition.

A case property alone must not become a resident question unless it is explicitly marked `residentAskable: true` and has a valid resident purpose.

### 6.3 Canonicalisation and alias resolution

Before deduplication, facts are mapped to canonical keys. Initial aliases include:

- last name, lastname, surname → `resident.surname`;
- first name, firstname, given name → `resident.first_name`;
- address, property address, affected address → `property.address`;
- postcode, postal code → `property.postcode`;
- phone, mobile, telephone → `contact.mobile`;
- email, email address → `contact.email`;
- date of birth, DOB → `resident.date_of_birth`.

Aliases are resolved using explicit ontology mappings first, then curated aliases, then high-confidence model suggestions requiring officer review.

Keys are invalid when they:

- are shorter than three characters;
- are single generic words with no namespace and no approved ontology mapping;
- are database column placeholders;
- duplicate another canonical fact;
- contain whitespace or unsupported characters;
- have no decision, fulfilment, communication or case purpose.

### 6.4 Acquisition strategy

Every fact is assigned one of:

- **Assurance:** captured securely as part of identity or property matching;
- **Retrieve:** obtained authoritatively from a connected system;
- **Confirm:** retrieved and confirmed by the resident;
- **Derive:** calculated by deterministic or approved model logic;
- **Ask:** supplied by the resident;
- **Staff supplied:** captured through operational work;
- **Human review:** requires accountable judgement;
- **Not required:** excluded from this procedure.

The existing public authoring labels may continue to show Retrieve, Confirm, Derive, Ask, Staff and Human review. Assurance is displayed as “Captured during secure verification”.

### 6.5 Progressive resolution

The planner builds an evidence dependency graph for each target decision. At runtime, the next interaction is selected by:

1. unresolved emergency or safeguarding decisions;
2. minimum assurance needed for the next action;
3. unresolved routing decisions;
4. facts required for case creation or connector invocation;
5. optional supporting evidence and communication preferences;
6. review and submission.

Conditional facts are not asked until their branch condition is true.

### 6.6 Case schema treatment

Case properties are classified as:

- resident-originated;
- retrieved;
- derived;
- workflow-generated;
- staff-entered;
- computed;
- system metadata.

The following patterns default to non-resident acquisition unless explicitly overridden:

- investigation, inspection or assessment outcome;
- completion, closure or decision date;
- assigned officer, team or contractor;
- responsibility or liability determination;
- internal summary, recommendation or approval;
- status, priority or SLA calculation;
- audit, provenance or system identifiers.

Required case properties that cannot be populated by the resident journey produce an operational readiness warning, not an automatic resident question.

## 7. AI Resident Journey Designer

### 7.1 Purpose

The Journey Designer transforms the constrained evidence plan into a coherent conversational design. It does not determine policy truth.

### 7.2 Model configuration

Model selection must be environment-configured:

- `RESIDENT_JOURNEY_SYNTHESIS_MODEL`;
- `RESIDENT_JOURNEY_CRITIQUE_MODEL`;
- `POLICY_ANALYSIS_EXTRACTION_MODEL`.

The Journey Designer defaults to the strongest approved reasoning model available through the configured gateway. The cheaper extraction model may continue to process source windows.

The chosen model, provider, prompt version, temperature, generation timestamp and response checksum are persisted in draft provenance and immutable publication metadata.

### 7.3 Synthesis prompt responsibilities

The system prompt instructs the model to:

- design a resident-facing public-service conversation, not a database form;
- use only facts and decisions in the supplied evidence plan;
- omit or reclassify facts a resident cannot know;
- ask the minimum questions required for safe routing and fulfilment;
- lead with urgent safety where relevant;
- group closely related fields;
- use plain UK English and explain unusual questions;
- choose only supported component types;
- create meaningful answer options, including “Not sure” where appropriate;
- create conditional branches rather than asking all possible questions;
- avoid repeating assurance or retrieved information;
- distinguish optional evidence from mandatory facts;
- provide privacy-aware answer echo labels;
- provide completion wording that reflects actual procedure behaviour;
- identify unresolved design questions rather than inventing policy.

### 7.4 Damp and Mould benchmark

The manually designed Camden Damp and Mould journey is used as a regression benchmark for service-design quality, not as a source of policy truth.

A generated hazard journey should normally include, where supported by the applicable evidence plan:

- an immediate medical or physical safety check;
- secure property matching and address confirmation;
- reporter relationship only where necessary;
- clear location and extent questions;
- immediate property risks such as active leaks, ceiling damage or water near electrics;
- prior report or treatment history;
- optional photograph upload;
- contact preference and accessibility requirements;
- a review card and clear next steps.

The model must not copy Camden-specific commitments, addresses, names or timeframes into another organisation.

### 7.5 Critique pass

A second model pass reviews the proposed journey against a fixed rubric:

- safety coverage;
- minimum-question discipline;
- resident comprehensibility;
- ability of the resident to answer;
- duplication;
- grouping and friction;
- component suitability;
- branch completeness;
- accessibility;
- policy and provenance fidelity.

The critique returns issues and suggested corrections. Deterministic blockers remain authoritative.

### 7.6 Failure behaviour

If Journey Designer invocation fails:

- officer-authored and locked content is preserved;
- deterministic acquisition planning is saved;
- no generic humanised semantic-key label is silently published;
- the draft shows a blocking “Journey design incomplete” issue;
- the officer may retry or author wording manually.

## 8. Conversational component registry

### 8.1 Required components

The runtime must support:

- yes/no;
- single-select cards;
- multi-select cards;
- short text;
- long text;
- number and decimal;
- currency;
- date;
- date and time;
- email;
- mobile/telephone;
- postcode;
- address lookup/confirmation;
- grouped form;
- photograph upload;
- document upload;
- consent/confirmation;
- appointment selection;
- payment;
- human handoff.

### 8.2 Typed values

Each component produces:

- a canonical stored value;
- a resident-friendly display value;
- validation status;
- optional redacted transcript value;
- component and schema version.

A date is stored as ISO `YYYY-MM-DD` and displayed in UK format. Attachment detection is based on the component/action type and evidence metadata, never string punctuation.

### 8.3 Grouped forms

Related low-risk fields may be collected together. Examples:

- first name, contact email and mobile;
- reporter name and relationship;
- accessibility and preferred contact method.

Secure assurance fields remain in the secure identity component and are not duplicated in normal grouped forms.

### 8.4 Validation

Components support:

- required and optional state;
- min/max length;
- numeric ranges;
- date constraints;
- regex or semantic validation;
- email and telephone validation;
- UK postcode normalisation;
- accepted MIME types and file-size limits;
- accessible inline error messages;
- server-side revalidation.

## 9. Runtime behaviour

### 9.1 Contextual answer echoes

After submission, the transcript displays a useful summary according to an explicit echo policy:

- full: “Affected rooms: Bathroom and bedroom”;
- summary: “Photograph added”;
- redacted: “Security information submitted”;
- hidden: no visible transcript entry.

Sensitive identity values are never echoed in full.

### 9.2 Editing answers

The review card provides an Edit action for every editable answer. Editing:

1. reopens the appropriate component with the current value;
2. writes a new answer event rather than altering history;
3. invalidates dependent derived decisions and review confirmation;
4. removes answers that are no longer applicable after branch changes;
5. returns the resident to the review card.

The runtime retains an append-only audit record of old and new values subject to data-classification rules.

### 9.3 Task continuity

Submitting a component must never restart the procedure or display the welcome state while an active task remains incomplete. The active task, active action and contract version are returned in every response and restored during polling.

### 9.4 Assurance deduplication

Facts captured during property or identity assurance are written under canonical semantic keys. Later acquisition treats them as satisfied. Address confirmation may be a separate Confirm interaction when an address is retrieved from the housing system.

## 10. Officer setup experience

### 10.1 Generated journey summary

After preparation, officers see:

- questions proposed;
- facts captured during assurance;
- facts retrieved;
- facts confirmed;
- facts derived;
- staff-supplied facts;
- human-review facts;
- excluded facts and reasons;
- safety and evidence coverage;
- model and prompt version;
- unresolved questions.

### 10.2 Journey tab

The Journey tab shows stages and grouped interactions rather than only a flat list of facts. Empty safety or evidence stages explain whether they are legitimately unnecessary or represent a blocker.

### 10.3 Information plan

The default view shows:

- resident-facing question;
- acquisition method;
- required/optional state;
- why it is needed;
- decisions supported;
- source confidence;
- case mapping.

The semantic key moves into **Advanced technical details** and is read-only by default. Remapping requires an explicit action and validation.

### 10.4 Prompt and model transparency

A Model and prompts panel shows:

- synthesis model;
- critique model;
- prompt version;
- generation time;
- exact system prompt template;
- the structured user payload with sensitive source text omitted or redacted;
- model response and critique for authorised service designers;
- provenance checksum.

### 10.5 Officer controls

Officers may:

- accept, edit, reject or lock an interaction;
- change acquisition mode;
- change grouping and order subject to safety constraints;
- preview all branches;
- inspect supporting policy passages;
- regenerate unlocked content;
- compare changes against the live version;
- publish only when release gates pass.

## 11. Publication gates

Publication is blocked when any of the following apply:

- an invalid or one-character semantic key exists;
- a resident-facing interaction has generic technical wording;
- a resident is asked for a staff or workflow outcome;
- a fact has no decision, fulfilment, communication or case purpose;
- duplicate canonical facts exist;
- assurance-captured information is asked again;
- an emergency/risk target decision has no pre-assurance evidence path;
- required evidence has no acquisition path;
- a declared component type is unsupported;
- required options are empty;
- validation metadata is inconsistent with the value type;
- branch conditions reference missing facts or values;
- review editing is unavailable;
- case creation is required but the case mapping is incomplete;
- model synthesis or critique failed and resident wording remains unreviewed;
- unresolved policy conflicts affect the journey.

Warnings include excessive question count, low-confidence wording, missing optional evidence, no notification channel and missing accessibility options.

## 12. Data contract changes

### 12.1 Fact additions

Resident contract facts gain:

- `purpose`;
- `groupKey`;
- `echoPolicy`;
- `displayLabel`;
- `satisfiedByAssurance`;
- `canonicalAliases`;
- `componentVersion`;
- `editable`;
- `residentCanKnow`.

### 12.2 Interaction groups

`interactionPlan.groups` contains:

- group key;
- title and introduction;
- stage and priority;
- fact keys;
- component type;
- conditions;
- echo policy.

### 12.3 Authoring provenance

Draft and published contracts record:

- evidence-plan version;
- synthesis and critique model names;
- prompt versions;
- prompt and response checksums;
- source/version pins;
- validation report;
- benchmark results;
- officer overrides and locks.

## 13. Telemetry and outcomes

Capture:

- number of questions asked per completed journey;
- retrieved-to-asked ratio;
- duplicate-question prevention count;
- abandonment by interaction;
- validation failures by component;
- “not sure” usage;
- edit-answer usage;
- average completion time;
- safety-route detection;
- officer edits to generated wording;
- generation and critique scores;
- policy-change impact on journeys.

No resident content is used for model improvement without the organisation’s configured data-governance basis.

## 14. Security, privacy and accessibility

- model calls receive only the minimum structured context required;
- secrets, connector credentials and unrestricted personal data are excluded;
- prompts and responses are retained according to organisation policy;
- answer echoes respect data classification;
- secure assurance information is never shown in the transcript;
- all components are keyboard-accessible and screen-reader labelled;
- errors are announced accessibly;
- colour is not the sole status indicator;
- question wording targets plain UK English;
- grouped forms remain short and usable on mobile.

## 15. Delivery increments

### Increment A: Correct the generated evidence plan

- canonical aliases and invalid-key rejection;
- target-decision filtering;
- case-schema resident/staff separation;
- assurance deduplication;
- safety/evidence release gates;
- semantic key moved to Advanced.

### Increment B: AI Journey Designer

- procedure-specific synthesis edge function;
- configurable high-quality model;
- prompt/model provenance;
- normalisation against allowed facts;
- critique pass and blocking failure state.

### Increment C: Typed component runtime

- date, number, email, telephone, postcode and grouped form;
- component validation;
- typed display formatting;
- attachment display bug removal.

### Increment D: Editable and contextual conversation

- privacy-aware answer echoes;
- per-answer Edit actions;
- dependent decision invalidation;
- active-action continuity during polling.

### Increment E: Regression quality assurance

- Damp and Mould benchmark fixture;
- generated journey snapshot tests;
- database and runtime integration tests;
- frontend build and accessibility checks.

## 16. Acceptance criteria

### Officer authoring

1. Preparing Damp and Mould does not generate a flat list containing investigation completion date or summary content as resident questions.
2. One-character or unnamespaced placeholder keys cannot be published.
3. The journey contains an immediate safety stage when hazard emergency/risk decisions exist.
4. The journey contains an evidence stage when a photograph/evidence path is supported.
5. Resident-facing wording is a complete, contextual question rather than a humanised key.
6. Semantic keys are hidden under Advanced technical details.
7. The model and prompt versions used are visible.
8. Regeneration preserves officer locks and reports changes.

### Resident runtime

9. Property assurance captures house number, postcode and surname once.
10. The same information is not requested later under aliases.
11. Dates use a date picker, validate and display as dates.
12. Contact details may be collected in a single grouped component.
13. Submitted answers show useful privacy-aware context rather than the generic “Information submitted”.
14. Every review item can be edited and returns to review.
15. Editing an upstream answer invalidates incompatible dependent answers.
16. The task never returns to the welcome state while an interaction is outstanding.
17. Evidence is displayed as evidence based on metadata, not string content.
18. Submission still triggers the configured procedure and produces the structured completion card.

### Damp and Mould quality benchmark

19. A default generated journey is recognisably comparable to the human-designed benchmark in safety ordering, property confirmation, hazard scope, evidence, history, contact preference and review.
20. The journey may differ in wording or branching where the organisation’s governed policy requires it, and those differences are explainable through provenance.

## 17. Definition of done

The increment is done when:

- the corrective PRD is committed;
- the evidence planner, Journey Designer and validator are implemented;
- typed components and edit-answer runtime are implemented;
- the policy-analysis and journey models are environment-configurable;
- prompt/model provenance is visible to officers;
- migrations and Edge Functions are deployable;
- automated checks cover the observed QA defects;
- the frontend build, Deno checks and database tests pass;
- a new immutable Damp and Mould contract can be generated and published without the defects documented above.
