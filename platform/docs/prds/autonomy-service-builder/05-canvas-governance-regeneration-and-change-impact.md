# PRD 05: Canvas Governance, Regeneration and Change Impact

**Status:** Proposed  
**Product area:** Procedure Canvas  
**Primary users:** Service designer, policy owner, service owner  
**Primary outcome:** Generated procedures remain safely editable and maintainable without allowing later regeneration to overwrite accountable human decisions.

## 1. Problem

AI-assisted generation is only useful if users can trust what happens after they edit the result. A naive regeneration model would either overwrite local operational decisions or become unusable once any manual change has been made.

Autonomy therefore needs first-class origin, review, locking, change-impact and diff behaviour at node, edge and configuration-item level.

## 2. Product principle

> Autonomy proposes changes to the Canvas. Accountable users decide which changes become part of the next procedure version.

## 3. Governance states

Every generated or manually authored Canvas item has an origin and review state.

### 3.1 Origin

- `generated_policy`: created from a policy decision or control;
- `generated_capability`: created from a system capability requirement;
- `generated_case`: created from case behaviour;
- `generated_communication`: created from a communication duty;
- `generated_operational`: created from a confirmed local choice;
- `manual`: created directly by a user;
- `legacy`: predates origin metadata.

### 3.2 Review state

- Suggested;
- Accepted;
- Edited;
- Rejected;
- Locked;
- Superseded;
- Conflicted;
- Invalid.

### 3.3 Lock scope

- wording;
- mapping;
- routing;
- configuration;
- full node;
- full stage.

## 4. Metadata requirements

Each node and edge may store:

```ts
interface CanvasGovernanceMetadata {
  origin: string;
  generationRunId?: string;
  sourceRequirementIds?: string[];
  policyDecisionIds?: string[];
  controlIds?: string[];
  capabilityVersionIds?: string[];
  accessPolicyVersionIds?: string[];
  provenanceRefs?: string[];
  reviewState: string;
  reviewedBy?: string;
  reviewedAt?: string;
  lockScope?: string;
  localRationale?: string;
  supersedesItemId?: string;
}
```

Metadata is not used as the only runtime security control. It exists for traceability, comparison and regeneration.

## 5. Initial review

After generation, the Canvas provides a review mode with filters:

- all suggestions;
- policy checkpoints;
- system actions;
- human review;
- unresolved choices;
- blockers;
- low confidence.

Users can:

- accept one item;
- accept a safe group;
- edit;
- reject;
- lock;
- inspect evidence and rationale.

Bulk acceptance is not available for conflicted, high-risk, low-confidence or access-sensitive items.

## 6. Regeneration triggers

A new change proposal may be requested when:

- policy source or pack changes;
- controls or decisions change;
- a connector capability is added, removed or versioned;
- runtime access policy changes;
- authentication methods change;
- case type changes;
- a local choice changes;
- the user explicitly asks Autonomy to improve the procedure.

No trigger silently alters the approved Canvas.

## 7. Change impact engine

### 7.1 Input comparison

Compare the current procedure release or draft against the proposed upstream versions.

### 7.2 Impact classes

- add node or route;
- remove node or route;
- alter decision configuration;
- alter required facts;
- alter mapping;
- replace capability version;
- strengthen assurance;
- weaken assurance request rejected by policy;
- change communication duty;
- invalidate case mapping;
- no operational impact.

### 7.3 Severity

- Blocking;
- Material;
- Review recommended;
- Informational.

### 7.4 Explanation

Every proposed change must explain:

- what changed;
- why it changed;
- source or capability evidence;
- affected nodes and paths;
- resident and staff impact;
- whether current live service remains valid;
- required approver.

## 8. Diff experience

### 8.1 Summary

```text
Policy and system changes affect this procedure

2 additions
1 routing change
1 access requirement strengthened
3 unaffected locked items
```

### 8.2 Canvas diff

Use overlays rather than a separate replacement workflow:

- green outline: proposed addition;
- amber outline: proposed modification;
- red strike or ghost: proposed removal;
- lock icon: preserved local item;
- conflict icon: change cannot be applied automatically.

Colour must be accompanied by text and icons.

### 8.3 Item review

For each proposal:

- current configuration;
- proposed configuration;
- reason;
- provenance;
- downstream impact;
- accept, reject or edit.

### 8.4 Apply

Accepted changes create a new draft Canvas version. The prior draft and live version remain available.

## 9. Merge rules

### Generated and unedited

May be replaced by a higher-confidence proposal after review.

### Generated and accepted

May be proposed for change but requires review when material.

### Edited

Preserve the user change. Generate a conflict or targeted patch rather than replacement.

### Manually added

Preserve by default. Mark invalid only when a referenced capability or node contract no longer exists.

### Locked

Never change automatically. Explain incompatibility if the lock prevents a valid new route.

## 10. Policy and security constraints

- A lock cannot preserve behaviour that is no longer legally or technically publishable without an explicit blocking warning.
- A procedure cannot retain a capability that has been administratively revoked.
- A procedure may retain a stronger local assurance requirement.
- A proposed weaker assurance requirement is ignored when the governing minimum is stronger.
- Policy changes requiring human review cannot be routed automatically merely because the existing Canvas did so.

## 11. Versioning

Store:

- generation and change-impact runs;
- source and target manifests;
- item proposals;
- review decisions;
- resulting Canvas version;
- user and time;
- model and prompt provenance;
- validation results.

## 12. Analytics

Capture:

- generated suggestions accepted, edited, rejected and locked;
- policy-change review time;
- number of preserved local changes;
- conflicts by category;
- procedures remaining on superseded policy or capability versions;
- time from upstream change to published service release.

## 13. Acceptance criteria

1. Generated nodes display origin and review state.
2. Users can accept, edit, reject and lock individual items.
3. Regeneration never silently overwrites an approved Canvas.
4. Locked and manually authored content is preserved by default.
5. Revoked capabilities cannot remain executable.
6. Policy and access changes produce explainable diffs.
7. Accepted changes create a new draft Canvas version.
8. Every change proposal retains provenance and reviewer identity.
9. Publication is blocked when preserved local content conflicts with mandatory policy or security constraints.
10. A policy update to the Damp and Mould service produces a focused Canvas diff rather than a rebuilt procedure.
