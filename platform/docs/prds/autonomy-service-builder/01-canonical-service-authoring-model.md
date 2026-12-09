# PRD 01: Canonical Service Authoring Model

**Status:** Proposed  
**Product area:** Autonomy Public Services  
**Primary outcome:** One coherent authoring and runtime model across policy, Canvas, data access, cases and experience.

## 1. Purpose

Autonomy currently contains several powerful artefacts that were introduced at different stages of product development. Without an explicit hierarchy, users and engineers can reasonably interpret the policy blueprint, Procedure Canvas, Resident Experience contract, case type or release configuration as competing sources of truth.

This PRD defines the canonical service model and the responsibilities of every artefact.

## 2. Product principle

> The Procedure Canvas is the authoritative, editable definition of operational orchestration. Policy and access contracts constrain it. The Resident Experience and staff experience are compiled projections of it.

## 3. Target architecture

```text
Governed source versions
        ↓
Policy pack and approved controls
        ↓
Published decision model and service requirements
        ↓
Procedure Canvas version
        ↓
Runtime access and assurance resolution
        ↓
Experience and case projections
        ↓
Immutable service release
```

## 4. Canonical artefacts

### 4.1 Governed source

Represents a versioned policy, piece of legislation, operational procedure, service standard, local guidance or supporting evidence.

Responsibilities:

- source content and classification;
- authority and applicability;
- effective dates;
- version lineage;
- indexing and provenance.

Does not:

- directly execute at runtime;
- silently change a live service;
- define vendor API details.

### 4.2 Policy pack

Groups source versions for a defined service context.

Responsibilities:

- source manifest;
- approved controls;
- review and publication status;
- compiled decision-model lineage.

### 4.3 Control

An atomic source-backed rule stating what the service must do, must not do or must send for accountable review.

Required fields:

- stable key;
- human-readable statement;
- statement type;
- applicability conditions;
- required facts;
- output or consequence;
- severity;
- violation behaviour;
- accountable owner;
- one or more mapped decisions;
- provenance;
- governance status.

### 4.4 Decision

A stable business question that groups relevant controls and yields an operational result.

Required fields:

- stable key;
- label;
- question;
- description;
- required and optional facts;
- supported outcomes;
- mapped control IDs;
- human-review behaviour;
- version.

Example:

```text
Key: investigation.route
Label: Choose the investigation route
Question: Which investigation route applies to this report?
Outcomes: standard, temporary_accommodation, urgent, needs_review
```

### 4.5 Semantic fact

A canonical unit of service information that can be asked, retrieved, confirmed, derived, supplied by staff or produced by workflow.

Required fields:

- key;
- label;
- value type;
- sensitivity and classification;
- aliases;
- provenance;
- permitted acquisition modes;
- purpose links to decisions, actions, communications or case fields.

### 4.6 Service requirement model

A versioned, structured output from policy analysis and human approval.

Contains:

- applicable decisions;
- required facts;
- control mappings;
- suggested stages;
- required capabilities;
- communication duties;
- evidence requirements;
- human-review conditions;
- unresolved local choices.

It is not an alternate workflow editor. It is an input to procedure generation and readiness.

### 4.7 Procedure Canvas

The visual and executable definition of the service procedure.

Responsibilities:

- sequence and dependency;
- branching;
- Policy checks;
- data retrieval;
- system updates;
- case actions;
- communications;
- human review;
- cross-procedure hand-offs;
- execution settings;
- local operational choices.

The Canvas is editable after generation and retains origin and governance metadata.

### 4.8 Connector capability manifest

A versioned contract describing a logical operation a connector can perform.

Contains:

- capability key and version;
- logical operation;
- canonical inputs and outputs;
- supported scopes;
- data classification;
- field exposure metadata;
- connector adapter binding;
- operational status.

### 4.9 Runtime access policy

A centrally governed contract defining whether a capability may be used and what assurance or resource relationship is required.

Contains:

- runtime scope;
- minimum identity assurance;
- required service relationship;
- required resource binding;
- accepted proof methods;
- allowed output fields;
- write permissions;
- fallback behaviour;
- version and owner.

### 4.10 Case type

A versioned schema and lifecycle for a durable operational record.

Responsibilities:

- properties and classification;
- status model;
- ownership model;
- SLA and statutory deadlines;
- permissions;
- layouts;
- publication version.

A case field does not automatically become a resident question.

### 4.11 Resident Experience contract

An immutable published projection of a procedure for a resident-facing channel.

Contains:

- presentation;
- discoverability and intents;
- minimum-sufficient information plan;
- typed interactions;
- assurance and binding requests;
- permitted capabilities;
- review-before-submit behaviour;
- completion content;
- case mapping;
- source and version pins.

### 4.12 Service release

The immutable deployment unit.

Pins:

- policy-pack version;
- decision-model version;
- service-requirement version;
- Canvas version;
- case-type version;
- connector capability versions;
- runtime access-policy version;
- authentication-method catalogue version;
- Resident Experience contract version;
- generated and accepted tests;
- model and prompt provenance.

## 5. Authority and precedence

When conflicts arise:

1. statutory and binding source authority is resolved through policy governance;
2. published controls and decision models define executable policy truth;
3. centrally governed runtime access policies define minimum permissions;
4. the approved Canvas defines operational sequence and local choices;
5. the case type defines durable record requirements;
6. the Resident Experience defines interaction presentation, not policy truth;
7. runtime state determines which facts, assurance claims and resource bindings are already satisfied.

A lower layer cannot weaken a higher-layer constraint.

## 6. Versioning rules

- Every published artefact is immutable.
- Draft artefacts may reference moving upstream drafts but cannot be released.
- A release pins exact versions and hashes.
- Existing sessions remain on the release with which they began unless a documented security revocation requires termination.
- Regeneration creates a proposal or new draft version, never an in-place mutation of a live release.

## 7. Product surfaces

### Train

Owns sources, policy packs, controls, decisions and service requirements.

### Procedures

Owns guided setup, Canvas authoring, Resident Experience compilation and tests.

### Connectors and Settings

Own connector connections, capability manifests, runtime access, authentication methods and organisational defaults.

### Cases

Owns case types, casework, human review and operational evidence.

### Releases

Owns release manifests, test evidence, deployment state and rollback.

### XFlow

Shows execution against the pinned Canvas and release artefacts.

## 8. Data model requirements

The implementation should expose stable IDs and version references for:

- `service_requirement_models`;
- `service_decisions`;
- `semantic_facts` or ontology-backed fact definitions;
- `procedure_canvas_versions` or equivalent version metadata;
- `connector_capability_versions`;
- `runtime_access_policy_versions`;
- `assurance_method_versions`;
- `service_release_manifests`.

Existing tables may be evolved rather than duplicated where they already provide the same responsibility.

## 9. API and runtime requirements

- Runtime calls must accept a service release or pinned version context.
- Connector execution must require a resolved capability and access decision.
- Policy evaluation must identify the decision, control set, model version and facts used.
- Experience compilation must consume the approved Canvas and access model.
- Audit events must identify all material version pins.

## 10. Acceptance criteria

1. Every authoring surface displays which artefact is authoritative.
2. The policy blueprint is not presented as a second procedure editor.
3. The Canvas remains the only visual operational workflow definition.
4. The Resident Experience cannot introduce actions absent from the approved Canvas or permitted capabilities.
5. A case property alone cannot become a resident question.
6. Connector installation alone cannot grant runtime access.
7. A release manifest can reconstruct the exact service behaviour used for any new execution.
8. Regeneration creates a controlled draft and preserves live versions.
9. Architecture documentation, TypeScript types and database schema use the same terminology.
