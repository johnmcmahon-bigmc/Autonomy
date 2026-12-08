# PRD 01: Ordered Resident Journey

**Status:** Implementation-ready  
**Depends on:** Existing policy-compiled Resident Experience and corrective journey intelligence  
**Primary surfaces:** Guided Service Setup, Procedure Resident Experience workspace, resident preview

## 1. Problem

The product currently exposes three partial representations of the resident experience:

- a generated Service Plan list of resident components;
- an information plan containing facts and acquisition modes;
- a Procedure Resident Experience workspace grouped into broad stages.

The runtime, however, executes an immutable invocation contract using fact stages, group ordering, priorities and conditional rules. The product does not make that exact sequence sufficiently obvious. A designer cannot reliably see which interaction comes first, which items are conditional, where assurance occurs, what the resident may edit or what happens at submission.

The current Journey tab also has no direct ordering controls. Although facts already carry `priority` and groups carry ordered `factKeys`, those controls are effectively technical implementation details rather than product functionality.

## 2. Outcome

The Resident Journey workspace becomes the authoritative business-facing projection of the contract that the resident runtime will execute.

It must show:

- the complete ordered flow from service entry through submission and completion;
- each interaction's source: Ask, Retrieve, Confirm, Derive, Evidence, Assurance, Staff or Human Review;
- which interactions are conditional and the plain-English condition;
- whether the resident can skip or edit the value;
- grouping and stage boundaries;
- protected dependencies and why an item cannot be moved;
- the Service submission boundary and linked Procedure;
- readiness gaps at the point they affect the journey.

## 3. Canonical sequence model

The published contract remains authoritative. The authoring projection is calculated from:

```ts
interactionPlan: {
  orderingStrategy: 'priority_then_declared';
  facts: RuntimeContractFact[];
  groups: RuntimeInteractionGroup[];
  reviewBeforeSubmit: ReviewBeforeSubmitConfig;
}
```

The visible sequence comprises:

1. entry and safety interruption;
2. pre-assurance interactions and groups;
3. assurance when required;
4. post-assurance interactions and groups;
5. evidence interactions and groups;
6. review and editable-answer summary;
7. submit Service;
8. start linked Procedure;
9. completion presentation.

The editor must not maintain a separate sequence that can drift from the contract.

## 4. Reordering rules

### 4.1 Designer-movable items

A designer may move:

- individual ungrouped facts within the same stage;
- facts within the same grouped interaction;
- a grouped interaction relative to another group in the same stage;
- optional evidence within the evidence stage;
- ordinary post-assurance interactions where no explicit dependency is violated.

Movement updates stable priorities in increments of 10 and, for grouped fields, the group's `factKeys` order. Saving a draft persists those values in both `requiredFacts` and `interactionPlan.facts`.

### 4.2 Protected constraints

The editor must prevent or automatically correct movement that would place:

- emergency or safeguarding detection after ordinary administration;
- an interaction before a fact required by its `offeredWhen` or `requiredWhen` condition;
- protected record display before the required assurance level;
- appointment selection before an availability capability or required property context;
- review before all blocking resident-askable facts are resolved;
- Service submission before review when review is enabled;
- completion before Procedure invocation succeeds;
- staff-supplied or human-review facts in the resident interaction sequence.

A disabled move control must expose the reason, for example: “This question identifies immediate danger and must remain before ordinary service questions.”

### 4.3 Movement across stages

Changing a fact's stage remains an advanced information-design action rather than a drag-and-drop reorder. A designer may explicitly change the stage from the Information Plan, subject to validation. Ordinary movement controls do not cross stage boundaries.

## 5. UX requirements

### 5.1 Journey header

Display:

- contract status and version;
- number of resident interactions;
- number of conditional routes;
- required assurance level;
- whether review before submission is enabled;
- linked Procedure and release readiness.

### 5.2 Ordered cards

Every visible interaction card contains:

- sequence number;
- resident-facing title or question;
- short purpose;
- acquisition badge;
- Required or Optional;
- Conditional badge and readable condition where relevant;
- Editable at review or Locked;
- source system or decision where relevant;
- move earlier and move later controls;
- Edit action opening the existing fact editor.

Grouped interactions appear as one numbered journey step with their internal fields numbered 4.1, 4.2 and so on. Groups move as a unit; their internal fields can be reordered separately.

### 5.3 Fixed journey events

The workspace always renders system events even though they are not editable facts:

- Verify identity or property, where required;
- Review your answers;
- Submit the Service;
- Start `{Procedure name}`;
- Show confirmation and next steps.

These events make the actual end-to-end flow intelligible and prevent the current impression that the journey ends with an arbitrary list of controls.

### 5.4 Preview parity

A “Preview this version” action starts a fresh preview session pinned to the draft or published contract version. The authoring sequence and preview sequence must be generated from the same normalized contract.

The first preview response should include the active contract version in diagnostic metadata. A mismatch between the workspace and runtime version is a blocking preview warning.

## 6. Information-plan consistency

The Service Plan and Resident Experience editor must resolve acquisition mode using this precedence:

1. `fact.acquisition.mode`;
2. generated `acquisitionMethod` or `acquisition_method`;
3. explicit `residentAskable === false` mapped to Staff;
4. Ask only as a final fallback.

Generated values such as `retrieve`, `derive`, `staff_capture` and `human_review` must not silently render as Ask.

The following semantic consistency checks are blocking:

- the same semantic key has different acquisition modes in the Service Plan and invocation contract;
- a fact marked Retrieve has no connector capability, assurance source or approved fallback;
- a fact marked Derive has no decision, expression or derivation reference;
- a resident question is marked `residentCanKnow: false`;
- a staff or human-review fact appears in a resident interaction group;
- duplicate interactions resolve to the same semantic key without an explicit confirmation purpose.

## 7. Persistence and versioning

Reordering changes the draft only. The live journey remains unchanged until publication.

On save:

- priorities are normalized deterministically;
- group order and group field order are persisted;
- review state becomes `edited` unless locked;
- ordering changes are recorded in authoring provenance;
- the draft checksum changes;
- any previous Ready status returns to Review until validation completes.

On publish:

- a new immutable invocation contract version is created;
- the Procedure or Service release pins that version;
- existing sessions remain pinned to the version with which they started.

## 8. Acceptance criteria

1. The Journey tab shows the same interaction order as the runtime for a published contract.
2. A designer can move an eligible ungrouped question earlier or later and persist the change.
3. A designer can reorder fields inside a group.
4. A designer can reorder groups within a stage.
5. Safety, assurance, review, submission and completion constraints cannot be violated.
6. Every disabled movement control explains the constraint.
7. Retrieved, derived, staff and human-review facts are visible in the overall journey context but are not rendered as resident questions.
8. Review cards identify which answers can be edited.
9. The Service submission and linked Procedure appear as fixed final journey events.
10. Publication is blocked when Service Plan acquisition and contract acquisition conflict.

## 9. Test scenarios

- Damp and mould: emergency warning remains first when ordinary description is moved earlier.
- Damp and mould: property context precedes MRI duplicate check and appointment availability.
- Complaint: complaint details may be reordered before desired remedy, but review remains last.
- Grouped contact details: email and mobile can swap order inside the group.
- Retrieved tenancy type never becomes a resident question after regeneration.
- Staff-captured investigation completion date remains outside the resident sequence.
- Reordering a draft does not alter an active resident session pinned to the previous version.