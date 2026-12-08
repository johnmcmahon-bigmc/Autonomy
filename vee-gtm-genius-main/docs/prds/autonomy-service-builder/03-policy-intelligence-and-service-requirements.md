# PRD 03: Policy Intelligence and Service Requirements

**Status:** Proposed  
**Product area:** Train  
**Primary users:** Policy owner, service designer, compliance owner  
**Primary outcome:** Approved policy interpretation becomes a clear, versioned service-requirement model that can drive Canvas generation and runtime assurance.

## 1. Problem

Policy-pack analysis already proposes controls, resident facts, stages and connector requirements. The output is valuable, but the concepts remain partially implicit and are not yet a complete, reusable contract for generating a procedure.

Service designers need to understand:

- what decisions the service must make;
- what controls inform each decision;
- which facts are required and why;
- what outcomes are valid;
- where human review is mandatory;
- what evidence, communications and capabilities are required;
- which matters are unresolved local choices.

## 2. Product vision

> Train should turn governed sources into an approved, human-readable statement of what the service must be capable of doing, without pretending that policy alone defines the complete operational workflow.

## 3. Core concepts

### 3.1 Control

An atomic source-backed rule.

Types:

- Must;
- Must not;
- Requires review.

### 3.2 Decision

A stable business question that evaluates one or more controls.

Examples:

- Which hazard route applies?
- Is an urgent response required?
- What must be communicated to the resident?
- Can this action continue automatically?

### 3.3 Required fact

Information needed to evaluate a decision, fulfil an action, meet an evidence duty, communicate appropriately or populate the minimum operational record.

### 3.4 Capability requirement

A logical operation the service must be able to perform, independent of vendor.

### 3.5 Service stage

A suggested coherent phase such as immediate safety, assurance, triage, fulfilment, communication or closure.

### 3.6 Local choice

An operational decision that cannot be derived safely from the governed source set.

## 4. Target service-requirement model

A published requirement model contains:

```ts
interface ServiceRequirementModel {
  id: string;
  serviceAreaId: string;
  policyPackId: string;
  policyPackVersion: number;
  decisionModelId: string;
  version: number;
  decisions: ServiceDecisionRequirement[];
  facts: ServiceFactRequirement[];
  capabilities: ServiceCapabilityRequirement[];
  stages: ServiceStageRequirement[];
  communications: CommunicationRequirement[];
  evidence: EvidenceRequirement[];
  humanReview: HumanReviewRequirement[];
  localChoices: LocalChoiceRequirement[];
  provenance: RequirementProvenance;
  status: 'draft' | 'review' | 'published' | 'superseded';
}
```

## 5. Decision requirements

Each decision must include:

- key;
- label;
- business question;
- description;
- mapped control IDs;
- required and optional facts;
- supported outcomes;
- default conservative outcome;
- whether human review can be required;
- recommended stage;
- source and model provenance;
- confidence and review state.

## 6. Fact requirements

Each fact must include:

- canonical semantic key;
- resident-facing label or question suggestion;
- value type;
- reason it is needed;
- linked decisions and actions;
- sensitivity and data classification;
- likely source: resident, connector, derivation, staff, assurance or review;
- timing or dependency;
- optionality;
- provenance and confidence.

A fact without a material purpose must not enter the published requirement model.

## 7. Capability requirements

Each capability requirement includes:

- stable capability key;
- plain-English label;
- purpose;
- required inputs;
- expected outputs;
- read or write intent;
- preferred stage;
- required runtime scopes;
- minimum data classifications;
- fallback need;
- whether the requirement is mandatory or desirable;
- provenance.

Examples:

```text
property.lookup
account.read_balance
repair.create
case.create
communication.send_confirmation
payment.create
appointment.find_slots
```

## 8. Communication and evidence requirements

Communication requirements must describe:

- trigger;
- audience;
- required content elements;
- deadline or timing;
- permitted channels;
- acknowledgement or proof requirements.

Evidence requirements must describe:

- evidence type;
- required or optional;
- accepted formats;
- purpose;
- stage;
- retention and sensitivity;
- alternatives or accessibility routes.

## 9. Human review requirements

Each review requirement includes:

- triggering decision or control;
- review purpose;
- accountable role;
- information available to the reviewer;
- permitted decisions;
- SLA or deadline;
- resident communication behaviour;
- default safe state while waiting.

## 10. AI and human governance

### AI may

- extract and normalise obligations;
- propose controls and decisions;
- identify facts, stages and capabilities;
- propose duplicate and conflict relationships;
- explain source interpretation;
- propose plain-English labels and questions.

### AI may not

- publish a control or requirement model;
- silently resolve conflicts between binding sources;
- invent system capabilities;
- infer local organisational ownership without confirmation;
- weaken a published access policy;
- alter a live procedure.

### Human review

- high-confidence, non-conflicting proposals may be accepted together;
- conflicts, weak provenance and material discretionary interpretations require individual review;
- accepted decisions and controls retain AI provenance and accepting-user identity;
- edited content retains both original proposal and approved value.

## 11. Train experience

### 11.1 Review summary

Show:

- source coverage;
- proposed and approved controls;
- decisions;
- required facts;
- capability gaps;
- unresolved conflicts;
- local choices.

### 11.2 Decisions view

Each decision card shows:

- label and question;
- outcomes;
- number of controls;
- facts required;
- suggested stage;
- review status.

### 11.3 Suggested resident facts

Read-only analysis view showing facts likely to be resident-facing, with the explanation that procedure-level Resident Experience configuration is authoritative.

### 11.4 Procedure and systems

Show:

- suggested stages;
- capability requirements;
- available matching connectors;
- missing or denied capabilities;
- human-review and communication requirements.

## 12. Publication

A requirement model may be published only when:

- every included control is approved;
- every decision has a label, question and supported outcome set;
- every required fact has a purpose;
- every mandatory capability has either a matching capability or an explicit unresolved blocker;
- source provenance is valid;
- conflicts are resolved or marked as release blockers;
- accountable owners exist for human review.

## 13. Change impact

When sources change, compare requirement versions and classify:

- new or removed controls;
- changed decision outcomes;
- new facts;
- capability changes;
- communication changes;
- altered human-review conditions;
- local choices invalidated by new policy.

The result becomes an input to Canvas regeneration and release impact.

## 14. Acceptance criteria

1. Policy analysis produces a versioned service-requirement draft.
2. Decisions are human-readable and no primary screen relies on raw keys.
3. Every published fact has a material purpose and provenance.
4. Capabilities are logical contracts, not vendor methods.
5. Suggested resident facts remain read-only analysis.
6. Human-review and communication duties are explicit.
7. Local choices are separated from policy-derived requirements.
8. Publication is deterministic and human-approved.
9. Requirement-model change impact can identify affected Canvas nodes and Resident Experience items.
10. Damp and Mould analysis yields usable decisions, facts, stages, communication duties and connector requirements for procedure generation.
