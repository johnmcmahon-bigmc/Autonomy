# Resident Experience Authoring and Service Invocation PRD Suite

**Status:** Implementation-ready  
**Owner:** Autonomous Public Services  
**Date:** 7 August 2026  
**Primary audience:** Product, Design, Engineering, Delivery and Assurance

## 1. Executive summary

Autonomy already contains the essential technical primitives for a governed resident experience: a policy-derived information plan, typed interaction facts, conditional requirements, progressive assurance, immutable invocation contracts, a conversational runtime and a Procedure Canvas.

The current product does not expose those primitives as one intelligible service design. A service designer can see descriptive lists, but cannot confidently answer four basic questions:

1. What will the resident actually experience, in order?
2. Which parts of that order can safely be changed?
3. What exact Service submission starts the Procedure?
4. What data and evidence will the Procedure receive?

This suite makes those answers explicit and authoritative. It introduces an ordered Resident Journey workspace, a system-managed Service Submission entry node, a visible submission data contract and release-readiness controls that prevent an unstartable Procedure appearing as a usable resident service.

## 2. Product outcome

A service designer can review a Service and understand, without reading technical JSON:

- every resident-facing interaction in runtime order;
- which information is asked, retrieved, confirmed, derived, captured as evidence or supplied later by staff;
- conditional routes and protected ordering constraints;
- the information the resident can edit before submission;
- the immutable data snapshot passed into the Procedure;
- the Service and Service release that trigger the Procedure;
- the first executable Procedure node after submission;
- any missing contract, mapping, connector capability or publication dependency.

The designer can reorder eligible interactions, save the draft, preview the resulting sequence and publish a new immutable contract. The Canvas begins with a read-only Service Submission entry node and the first executable node is ordinarily Create Autonomy Case or another explicitly designed operational action.

## 3. Suite contents

| PRD | Purpose |
|---|---|
| [01. Ordered Resident Journey](./01-ordered-resident-journey.md) | Makes the actual experience visible and allows safe reordering. |
| [02. Service Submission Entry Node](./02-service-submission-entry-node.md) | Adds a new Canvas node type that identifies the triggering Service and release. |
| [03. Resident Submission Data Contract](./03-resident-submission-data-contract.md) | Shows exactly what facts, evidence, assurance and metadata are made available to the Procedure. |
| [04. Service Plan and Preview Readiness](./04-service-plan-and-preview-readiness.md) | Makes all Service Plan sections expandable, fixes misleading readiness and prevents broken preview starts. |
| [05. Delivery Plan and Acceptance](./05-delivery-plan-and-acceptance.md) | Defines sequencing, migrations, tests, deployment and end-to-end acceptance. |

## 4. Canonical product model

```text
Service Plan
  describes the governed operating design
        ↓
Resident Journey Draft
  orders and configures the resident-facing interactions
        ↓
Published Invocation Contract
  immutable facts, groups, conditions, assurance, review and completion
        ↓
Resident Experience Runtime
  collects the minimum required facts and evidence
        ↓ resident reviews and submits
Service Submission Snapshot
  immutable values, provenance, assurance and evidence references
        ↓
Service Submission Entry Node
  identifies the calling Service and exposes the submission contract
        ↓
Procedure Canvas
  performs bounded operational work across Autonomy and connected systems
```

## 5. Product principles

### 5.1 One authoritative sequence

The sequence shown in the authoring workspace must be generated from, and saved back into, the same ordered contract used by the runtime. The Service Plan must not present a second non-executable interpretation as though it were the live flow.

### 5.2 Constrained reordering

Designers may reorder ordinary interactions, groups and optional evidence where dependencies permit. Safety interruption, assurance before protected access, review before submission and completion after successful invocation remain protected constraints.

### 5.3 Submission is an explicit boundary

Resident interaction and operational execution are separate runtimes. The submission event is the governed boundary between them and must be visible in both authoring surfaces.

### 5.4 The Procedure receives a contract, not an opaque form payload

Every submitted value has a semantic key, acquisition mode, type, provenance, sensitivity treatment and mapping. The Procedure must never rely on screen position, label text or a generic untyped JSON body.

### 5.5 System-managed entry, designer-managed work

The Service Submission entry node is derived from the Procedure relationship and published contract. It cannot be deleted, duplicated or rewired into an invalid start state. The first node after it is the first executable operational step and remains designer-controlled.

### 5.6 Preview means runnable

A resident service must not be offered as a clickable preview capability unless a compatible published invocation contract exists. Draft-only services may be shown in an authoring readiness view, but not as apparently working resident options.

## 6. Scope

### Included

- ordered end-to-end resident journey presentation;
- eligible interaction and group reordering;
- explicit fixed dependencies and reasons;
- persisted priorities and group order;
- resident-editable answer visibility;
- submission contract and Procedure input mapping;
- Service Submission Canvas node type;
- automatic insertion for Service-invoked Procedures;
- Service and Procedure release visibility;
- expandable Service Plan sections;
- acquisition-method consistency;
- preview capability readiness filtering;
- actionable runtime error messages;
- deterministic tests and release gates.

### Excluded from this increment

- a free-form visual branching designer separate from the existing contract model;
- arbitrary movement of interactions across safety or assurance boundaries;
- connector-specific field mapping editors beyond the existing semantic and capability mappings;
- changing policy truth or approved decision logic from the journey workspace;
- replacing the conversational runtime;
- pre-creating an operational case before the Procedure runs.

## 7. Success measures

- A service designer can correctly describe the resident journey and post-submission Procedure from the UI alone in usability testing.
- The preview and published runtime present the same ordered interactions for the same contract version.
- No live preview capability is returned without a published invocation contract.
- Every Service-invoked Procedure Canvas contains exactly one system-managed Service Submission entry node.
- Every published contract exposes a complete submission schema and mapping summary.
- Reordering an eligible interaction changes runtime order after publication without changing semantic keys or policy decisions.
- Contradictory acquisition modes, duplicate interactions and missing submission mappings block publication rather than receiving a 100/100 quality result.

## 8. Delivery slices

1. **PRD and contract alignment**: this suite.
2. **Resident Journey authoring**: ordered workspace, safe movement, submission data view and Service Plan disclosures.
3. **Service Submission Canvas boundary**: node type, automatic insertion, immutable metadata and first-executable-node semantics.
4. **Preview and release assurance**: readiness filtering, actionable errors and semantic quality gates.

The detailed implementation sequence and acceptance matrix are defined in PRD 05.