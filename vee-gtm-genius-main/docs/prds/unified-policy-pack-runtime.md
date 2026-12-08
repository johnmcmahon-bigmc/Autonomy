# PRD: Unified Policy Pack Runtime for Policy Gates

## Status

Implementation-ready. This PRD defines the target product architecture and the staged removal of the former Policy Library.

## Executive decision

**Train policy packs are the sole user-authored source of policy.**

The separate Policy Library and manually maintained `policy_rules` records are deprecated. Policy Gate nodes do not read or author an independent rule library.

The runtime must not reinterpret complete source documents independently on every execution. Instead:

> Governed sources and approved policy controls are authored in Train, published as a versioned policy pack, compiled into an immutable executable decision model, and evaluated by Policy Gate nodes at runtime.

The compiled model is an internal, source-linked derivative of the published pack. It is not a second place where users maintain policy.

---

## 1. Summary

Today the platform has two policy representations:

1. Train policy packs containing governed knowledge documents.
2. A separate Policy Library containing manually entered Must / Must not rules in `policy_rules`.

Policy Gate nodes currently select a `policy_rules.policy_key`; publishing a Train pack does not make that pack the executable authority used by the gate.

This creates duplicated maintenance, policy drift, weak provenance and ambiguity about which representation is authoritative.

The target lifecycle is:

```text
Add governed source
→ Index
→ Add to draft policy pack
→ Add or review explicit policy controls
→ Analyse impact
→ Compile executable decision model
→ Validate and approve
→ Atomically publish pack and model
→ New executions evaluate the published version
```

---

## 2. Product proposition

> Author policy once, govern it in Train, and have every relevant procedure enforce the published version automatically.

Users should understand the model as:

- **Knowledge sources** contain authoritative or operational source material.
- **Policy controls** express approved Must, Must not and Requires review interpretations inside a pack.
- **Policy packs** establish which sources and controls govern a service, including precedence and version.
- **Compilation** produces executable facts, rules, decisions, evidence requirements, outcomes and exceptions.
- **Policy Gates** evaluate named target decisions against that compiled model.
- **Audit evidence** records the exact pack, model, controls, rules and sources used.

There is no separate user-facing policy repository requiring the same policy to be entered again.

---

## 3. Goals

1. Make Train policy packs the sole user-authored policy surface.
2. Ensure every new Policy Gate evaluates a model derived from the published pack.
3. Retain a performant executable representation optimised for consistent runtime decisions.
4. Require source provenance for compiler-extracted rules and accountable provenance for local controls.
5. Allow policy changes to affect new executions without a code deployment.
6. Preserve the exact policy and model version used by historical executions.
7. Detect changes to questions, evidence, deadlines, decisions, routes and escalation.
8. Remove create, edit and delete functions from the former Policy Library.
9. Support shared sources across multiple service-area packs.
10. Fail safely when policy is absent, invalid, contradictory, expired or unavailable.

---

## 4. Non-goals

This increment does not:

- ask an LLM to reinterpret full policy documents independently for every case;
- allow Policy Gate nodes to contain free-text policy;
- make an uploaded or indexed draft source live automatically;
- remove human approval from high-impact policy changes;
- replace deterministic workflow conditions with unrestricted AI judgement;
- claim that compilation is legal approval;
- silently move an in-progress execution to a newly published model.

---

## 5. Product principles

### 5.1 One authored source of truth

Policy content originates from governed Train sources and pack-scoped controls. Supported source types include legislation, statutory guidance, local policy, procedures, service standards, operational guidance, safeguarding policy and communication guidance.

### 5.2 Compiled does not mean separately authored

The executable decision model is generated from a specific pack version, immutable after publication, inspectable, reviewable and source-linked.

Users do not independently edit the published compiled JSON. Where compilation is wrong, they correct source metadata, add an interpretation source, amend a proposed rule through a governed control, or resolve a conflict inside the draft pack.

### 5.3 Publication is the runtime boundary

Uploading or indexing a source cannot alter live behaviour. Only atomically publishing an approved pack and validated model changes the version used by new executions.

### 5.4 Version pinning

Every governed execution must retain:

- policy-pack ID and version;
- decision-model ID and version;
- compiled model hash;
- compiler and schema version;
- rules and controls evaluated;
- source references used.

### 5.5 Conservative failure

Critical or blocking policy must not silently default to Allow. Missing policy, a missing model, evaluation failure, missing facts or unresolved ambiguity must route to `needs_review` unless an approved deterministic rule explicitly provides another safe result.

---

## 6. Terminology

| Term | Definition |
|---|---|
| Knowledge source | Original governed document or website added through Train. |
| Policy pack | Versioned, approved bundle governing one service area. |
| Pack document binding | Purpose and precedence assigned to a source in a pack. |
| Policy control | Pack-scoped Must, Must not or Requires review statement with accountable provenance. |
| Compiled decision model | Executable facts, rules, decisions, outcomes and review conditions derived from a pack. |
| Target decision | Named decision required by a procedure, such as `hazard.urgency`. |
| Policy Gate | Procedure node evaluating runtime facts against target decisions in the compiled model. |
| Source reference | Traceable link from a rule to its source document and supporting passage. |
| Active pack | Published pack-model pair used for new executions in a service area. |

---

## 7. Proposed architecture

```text
┌────────────────────────────────────────┐
│ Train: governed sources                │
│ Legislation, guidance, local policy    │
└───────────────────┬────────────────────┘
                    │ bind with purpose and precedence
                    ▼
┌────────────────────────────────────────┐
│ Draft policy pack vN                   │
│ + approved Must/Must-not controls      │
└───────────────────┬────────────────────┘
                    │ compile
                    ▼
┌────────────────────────────────────────┐
│ Draft executable decision model        │
│ Facts, rules, decisions, evidence,     │
│ outcomes and review conditions         │
└───────────────────┬────────────────────┘
                    │ validate and approve
                    ▼
┌────────────────────────────────────────┐
│ Atomically published pack + model      │
└───────────────────┬────────────────────┘
                    │ resolve at execution
                    ▼
┌────────────────────────────────────────┐
│ Procedure Policy Gate                  │
│ evaluates named target decisions       │
└────────────────────────────────────────┘
```

### Runtime resolution

At execution or gate evaluation:

1. Resolve the procedure and service area.
2. Resolve or use the pinned active pack and published model.
3. Determine the target decision configured on the Policy Gate.
4. Retrieve only rules applicable to that decision.
5. Evaluate those rules against scoped runtime facts.
6. Persist the decision, missing facts, evidence, source references and model hash.
7. Route through Allow, Deny or Needs review.

---

## 8. Functional requirements

### FR1: Train is the canonical policy surface

Train → Policies is the only place where users establish governing sources, precedence, interpretations, controls, compilation and publication.

The former global Policy Library becomes a compatibility notice and then is removed.

### FR2: Compilation is part of publication

A pack cannot become active unless:

- it contains a governed source;
- binding sources are indexed and in force;
- the model matches the required schema;
- compiler-extracted rules have source references;
- active policy controls are approved;
- critical conflicts have been resolved;
- affected procedure target decisions remain available.

### FR3: Reproducible compilation

The compiler records:

- pack ID and version;
- ordered source manifest and checksums;
- controls and control versions;
- compiler version, model and prompt version;
- schema version;
- input and output hashes;
- validation results;
- unresolved questions and conflicts;
- reviewer and approval metadata.

### FR4: Executable rule schema

Each rule contains at least:

```json
{
  "ruleId": "hazard-immediate-danger-001",
  "name": "Immediate danger must not use the routine route",
  "targetDecisions": ["hazard.urgency", "hazard.route"],
  "conditions": [],
  "must": [],
  "mustNot": [],
  "requiredFacts": [],
  "evidenceRequirements": [],
  "result": { "decision": "needs_review", "route": "emergency" },
  "severity": "critical",
  "onViolation": "human_review",
  "sourceRefs": []
}
```

### FR5: Conflict and precedence handling

Compilation considers authority, binding status, pack precedence, effective dates, jurisdiction and document purpose. Material conflicts in binding sources are never silently reconciled.

Critical conflicts block publication.

### FR6: Policy Gate configuration

The node displays the active pack and model version and allows the author to select one target decision exposed by the compiled model.

It does not allow rule, severity, source or violation-behaviour editing.

The node stores target-decision identifiers and model metadata for traceability. A compatibility transport token may be retained while the executor contract is migrated.

### FR7: Procedure binding

Procedures bind to decision models and target decisions without hard-coded conversational questions. Publishing a compatible new pack version does not require rebuilding the procedure.

Removing or renaming a target decision used by a live procedure is a breaking change and blocks activation until resolved.

### FR8: Runtime response

Policy evaluation returns:

```json
{
  "decision": "allow",
  "reason": "The required facts satisfy the published rule.",
  "decision_outputs": {},
  "rules_evaluated": [],
  "missing_facts": [],
  "source_refs": [],
  "policy_pack": { "id": "uuid", "name": "string", "version": 4 },
  "decision_model": { "id": "uuid", "version": 4, "hash": "sha256" }
}
```

### FR9: Version pinning

A resumed or retried execution continues using the model version with which it started unless a governed migration is explicitly initiated.

### FR10: Atomic activation

Activation retires the previous active pack and model and publishes the new pair in one database transaction. A compilation or validation failure leaves the currently active pair unchanged.

### FR11: Change impact

Draft publication shows changes to questions, evidence, deadlines, decisions, routes, exceptions, communications and human-review conditions, including affected procedures.

### FR12: Explainability

Execution trace exposes the decision, reason, rules applied, facts and missing facts, source references, pack version, model hash and whether bounded model interpretation was used.

### FR13: Shared policy

A governed source may be reused across multiple service-area packs while retaining pack-specific purpose, precedence and interpretation.

---

## 9. Train user experience

The policy-pack detail view contains:

1. **Governed sources**: ordered documents with purpose, authority, binding status, dates and indexing state.
2. **Policy controls**: Must, Must not and Requires review controls with owner, provenance, scope, severity and status.
3. **Executable model**: source-linked facts, rules, decisions, outcomes and human-review conditions.
4. **Conflicts and gaps**: unresolved questions, unsupported rules, expired sources and incompatible procedures.
5. **Impact**: comparison with the active version.
6. **Approval**: compiler metadata, readiness checks and Compile & publish.

Published packs are immutable. Changes create or use a new draft pack version.

---

## 10. Legacy Policy Library deprecation

### Product removal

Remove or redirect:

- `/policy-library` authoring;
- New, edit and delete policy actions;
- service-area legacy policy binding UI;
- legacy policy selection in the Policy Gate modal.

### Code deprecation

Deprecate:

- Policy Library mutation hooks;
- service-area policy-binding mutation hooks;
- runtime reads from `policy_rules` for newly saved nodes;
- the v1 evaluator contract once existing nodes are migrated.

### Database sequence

1. Freeze user writes.
2. Migrate existing rules into review-required pack controls.
3. Update Policy Gate nodes.
4. Log compatibility-path usage.
5. Remove application references.
6. Retain read-only legacy tables for one release.
7. Drop them after verification.

---

## 11. Legacy-data migration

Each legacy rule becomes a draft pack-scoped control preserving:

- its statement;
- source citation;
- severity;
- violation behaviour;
- service-area binding;
- legacy key and name;
- available creation metadata.

Migrated controls are labelled **Migrated · review required**. They are not automatically approved or published because their owner and target decisions may be unknown.

Existing nodes retain a temporary compatibility evaluator until they are re-saved against target decisions from a published Train model.

---

## 12. Evaluation design

The compiled model supports:

- **Deterministic rules** for structured conditions and results.
- **Deterministic evidence completeness** where missing facts force review or further capture.
- **Bounded model evaluation** only where controlled interpretation remains necessary.

A bounded evaluator receives only the relevant compiled rules, source references and scoped case facts. It cannot search the full policy library or create new policy.

---

## 13. Failure behaviour

| Failure | Required behaviour |
|---|---|
| No active pack or model | Needs review; do not default Allow. |
| Binding source unindexed or expired | Block publication. |
| Rule lacks provenance | Block publication. |
| Conflicting binding sources | Block publication. |
| Target decision removed | Block activation while a live procedure depends on it. |
| Runtime evaluator unavailable | Blocking or critical policy routes to review. |
| Required fact missing | Return missing fact or Needs review. |
| Source changes during execution | Continue with pinned version. |
| Pack retired without replacement | Prevent new governed executions. |

---

## 14. Security and governance

Editing and approval permissions are separable. Only authorised roles can add binding sources, alter precedence, approve controls, accept conflicts and publish packs.

Every publication records the actor, source manifest, controls, pack and model IDs, hashes, impact summary, accepted unresolved matters and timestamp.

---

## 15. Acceptance criteria

### Single source of truth

- [ ] Users cannot create or edit executable policy in a separate Policy Library.
- [ ] Every new Policy Gate traces to a published Train policy pack.
- [ ] Newly saved gates do not store a standalone legacy policy key.

### Compilation

- [ ] Compile & publish validates a decision model before activation.
- [ ] Compiler-extracted rules without source references block publication.
- [ ] Approved controls are included unchanged in the compiled model.
- [ ] Critical conflicts block publication.

### Runtime

- [ ] Policy Gates resolve target decisions from the active published model.
- [ ] The result includes pack and model provenance.
- [ ] Missing or failed critical policy evaluation returns Needs review.
- [ ] Historical node evidence retains model and source references.

### Change management

- [ ] A new pack version changes new-execution behaviour without code deployment.
- [ ] Impact analysis identifies affected procedures.
- [ ] Breaking target-decision changes block activation.

### Legacy removal

- [ ] Legacy rules migrate into draft controls.
- [ ] The Policy Library authoring route is retired.
- [ ] Compatibility-path use is measurable before legacy tables are dropped.

---

## 16. Implementation phases

### Phase 1: Runtime foundation

- formalise the compiled schema;
- include controls in compilation;
- evaluate published models;
- retain legacy compatibility.

### Phase 2: Train publication lifecycle

- add control authoring;
- compile and validate on publication;
- atomically activate pack and model;
- expose conflicts and validation.

### Phase 3: Procedure integration

- replace policy selection with target-decision selection;
- display applicable published rules and provenance;
- validate procedure compatibility.

### Phase 4: Legacy migration

- freeze Policy Library writes;
- migrate rules as draft controls;
- re-save nodes against published target decisions;
- monitor compatibility use.

### Phase 5: Removal

- remove legacy hooks and evaluator fallback;
- remove legacy tables after a safe retention period.

---

# Addendum: Pack-scoped policy controls and approved interpretations

## Product decision

Train policy packs allow authorised users to add explicit **Must**, **Must not** and **Requires review** controls.

These controls are part of the policy-pack version. They are versioned, reviewed and published with its governed sources. They do not exist in a separate Policy Library and cannot be independently selected by a Policy Gate.

Policy Gate nodes continue to select target decisions from the published compiled model, not individual manually authored controls.

## Why this is necessary

Source documents often state duties or outcomes without expressing every operational rule in machine-executable form. Organisations also need to record approved local interpretations, such as:

- evidence combinations that require human review;
- safety checks that must precede an appointment;
- vulnerability-based communication routes;
- conditions under which a routine workflow must not proceed.

Without governed controls, the compiler would become the only mechanism for executable policy to enter the platform. That would make accountable interpretation difficult and would remove a valuable capability from the former Policy Library.

The capability must not recreate a second library. It is an integral section of the policy pack.

## Control types

| Type | Meaning | Provenance requirement |
|---|---|---|
| Extracted rule | Compiler-proposed from governed source text | Precise source reference required. |
| Approved interpretation | Human clarification of what a source means operationally | Source reference and rationale required. |
| Local operational control | Organisation-specific constraint on service operation | Local policy, procedure or accountable governance rationale required. |
| Conflict resolution | Approved resolution of inconsistent sources | Conflicting sources and resolution rationale required. |

## Control structure

Each control includes:

```json
{
  "controlId": "hazard-immediate-danger-001",
  "statementType": "must_not",
  "statement": "A report involving water near electrics must not follow the routine route.",
  "targetDecisions": ["hazard.urgency", "hazard.route"],
  "conditions": [],
  "requiredFacts": [],
  "result": { "decision": "needs_review", "route": "emergency" },
  "severity": "critical",
  "onViolation": "human_review",
  "sourceRefs": [],
  "rationale": "Approved local interpretation of the immediate-danger duty.",
  "ownerRole": "Housing Service Owner",
  "effectiveFrom": "2026-07-23",
  "effectiveTo": null,
  "status": "approved"
}
```

The UI presents structured fields rather than JSON:

- Must, Must not or Requires review;
- plain-English statement;
- target decisions;
- conditions and required facts;
- resulting route or decision;
- severity and violation behaviour;
- source or governance citation;
- rationale;
- accountable owner;
- effective dates and approval status.

## Source and authority requirements

An approved interpretation cites the source it interprets.

A local operational control cites a local policy, procedure, service standard or documented governance decision. The system clearly distinguishes statutory requirement from local operating choice.

A control cannot silently override a higher-authority source. Potential conflict with legislation, statutory guidance or a higher-precedence binding source blocks publication until resolved.

A local control may impose a more cautious or higher operational standard; it may not weaken a binding requirement.

## Compilation behaviour

The compiler processes both governed sources and approved controls. Approved controls are explicit compiler inputs and are merged into the model after model-assisted extraction so they cannot be omitted or materially rewritten.

The compiled rule retains the control ID, origin, source references, author, approver, rationale, owner and pack version.

## Review experience

Inside Train, authorised users can:

- accept or reject compiler-proposed rules;
- amend a proposal by creating a governed control;
- add a local control;
- compare it with source material;
- see affected target decisions and procedures;
- approve or retire the control.

Amending a proposal creates a versioned control inside the draft pack. It does not edit published compiled output directly.

## Publication rules

A pack cannot publish where:

- an active control is not approved;
- an approved control has no accountable owner;
- provenance and governance rationale are both absent;
- the control conflicts with higher-authority policy;
- a target decision does not exist;
- a critical compiler/source discrepancy remains unresolved.

## Policy Gate boundary

Policy Gate nodes cannot author or edit controls, severity, sources or violation behaviour. They display the applicable published rules and select the decision scope to evaluate.

## Migration

Former `policy_rules` records become draft pack-scoped controls and preserve their statements, citations, severity, violation behaviour, bindings and legacy identifiers. They are marked **Migrated · review required** and are not published automatically.

## Addendum acceptance criteria

- [ ] An authorised user can add Must, Must not and Requires review controls to a draft pack.
- [ ] A control cannot exist independently of a policy-pack version.
- [ ] Approval requires accountable provenance.
- [ ] Approved controls are compiled into the executable model without material rewriting.
- [ ] Policy Gate nodes cannot author policy.
- [ ] Legacy rules migrate into review-required controls.
- [ ] Publishing a control creates a new pack and model version.
- [ ] Historical evidence retains the exact control and model version evaluated.

## Final architecture decision

The simplification is not to remove executable models and make every gate reread source documents. It is to remove duplicate policy authoring while keeping a compiled, immutable and source-linked runtime artefact.

> Govern policy once in Train; compile it once at publication; evaluate it consistently everywhere.
