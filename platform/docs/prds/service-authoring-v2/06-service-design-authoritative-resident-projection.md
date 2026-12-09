# PRD 06: Service Design authoritative Resident Experience projection

**Status:** Implemented by PR
**Primary surfaces:** Service Designer, Resident Experience

## Problem

A Resident Experience rebuild could complete successfully while reproducing the same stale semantic journey. Clearing the editable draft did not clear the broader policy-analysis, decision-model and case-schema inputs used by `compileResidentExperience`. Those inputs rebuilt the old semantic fact set before the latest Service Design was consulted. The Resident Journey model then operated only over the already-supplied fact keys, so it could reword or reorder stale facts but could not replace them with the semantic facts in the new Service Design.

This was visible in Housing Complaints after a materially improved Service Design: the rebuilt journey still asked for broad housing facts such as housing agreement type and management arrangement, and Submission data still included unrelated legacy values.

## Decision

When a completed Service Design exists, its `facts` collection is the authoritative semantic projection for the Resident Experience draft.

The earlier policy, case, connector and Procedure compilation remains useful operational context, but it must not independently reintroduce semantic facts that the latest governed Service Design has excluded.

The projection occurs before minimum-sufficient evidence planning and before the Resident Journey model is called:

1. compile the governed operational baseline;
2. project the latest Service Design semantic fact set over that baseline;
3. retain verified connector/case metadata only for matching semantic keys;
4. map Service Design acquisition methods into Resident Experience acquisition modes;
5. run minimum-sufficient evidence planning;
6. ask the Resident Journey model to design wording, ordering and grouping over that projected fact set;
7. validate and save the draft.

## Invariants

- A Service Design fact omitted from the previous Resident Experience may be added.
- A previous policy/case fact omitted from the latest Service Design is removed from the rebuilt draft.
- A matching semantic fact may retain verified connector capability and case mappings.
- `retrieve`, `confirm`, `derive`, `ask`, `evidence`, `staff_capture` and `human_review` preserve their acquisition semantics.
- Service Design readiness blockers remain publication blockers in Resident Experience.
- The model must not resurrect facts absent from the supplied Service Design semantic set.
- The published Resident Experience remains unchanged until the rebuilt draft is explicitly published.
- The Service-to-Procedure submission boundary remains explicit and continues to show the exact semantic outputs being handed off.

## User feedback

A successful rebuild reports the resulting resident-interaction count, semantic-output count and semantic fact delta (`added` and `removed`). This prevents a visually successful generation run from concealing a no-op semantic rebuild.

## Regression scenario

Starting with a stale Housing Complaints draft containing:

- `housing.agreement.type`
- `housing.management.arrangement`
- `property.defect.responsibility`

and a latest Service Design containing:

- `complaint.description`
- `complaint.desired_outcome`
- `complaint.occurred_at`

Rebuild must remove the former set and make the latter set authoritative. Submission data must be generated from the replacement set.
