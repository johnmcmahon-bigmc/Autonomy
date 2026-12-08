# PRD 05: Delivery Plan and Acceptance

**Status:** Implementation-ready  
**Delivery approach:** Three implementation pull requests following the PRD suite

## 1. Delivery principles

The work is split so each pull request has one coherent product boundary and can be reviewed, tested and deployed independently.

- Do not create a second resident runtime.
- Preserve existing published contract compatibility.
- Do not introduce a duplicate trigger between resident submission and Procedure execution.
- Make authoring changes draft-only until explicit publication.
- Use additive contract fields and client normalization for legacy data.
- Keep Service, Procedure, Canvas and invocation-contract releases separately identifiable and pinned.

## 2. Pull request sequence

### PR A: Ordered Resident Journey and submission visibility

Scope:

- ordered journey presentation in `ProcedureResidentExperienceSheet`;
- safe move earlier/later controls;
- group and fact order persistence;
- fixed assurance, review, submission, Procedure and completion events;
- Submission data tab;
- generated acquisition-method normalization;
- consistent expandable Service Plan sections;
- semantic consistency validation.

Expected files include:

- `src/components/publicServices/ProcedureResidentExperienceSheet.tsx`;
- `src/hooks/useProcedureResidentExperience.ts`;
- a new pure ordering/submission projection utility and tests;
- `src/components/publicServices/ServicePlanExperience.tsx`;
- `src/components/publicServices/ServiceDesignSections.tsx`;
- relevant presentation tests.

No database migration is required if existing priorities, groups and contract JSON remain the persistence mechanism.

### PR B: Service Submission Canvas boundary

Scope:

- new `serviceSubmissionNode` renderer;
- node registration and serialization rules;
- automatic insertion/normalization for Service-invoked Procedures;
- system-managed deletion/clone/configuration restrictions;
- side panel showing Service and submission contract metadata;
- Canvas readiness validation;
- first-executable-node semantics.

Expected files include:

- `src/components/stars/canvas/nodes/ServiceSubmissionNode.tsx`;
- `src/components/stars/canvas/StarCanvasBuilder.tsx`;
- `src/components/stars/canvas/canvasUtils.ts` or a dedicated normalizer;
- Procedure workspace integration;
- node and serialization tests.

A database migration is required only if Service linkage and contract metadata are not available through existing Procedure authoring profile/context RPCs. Prefer deriving the node from those authoritative records rather than duplicating them in a new table.

### PR C: Preview and release assurance

Scope:

- capability eligibility requires a published invocation contract;
- dedicated query/RPC or relation-aware client query;
- actionable Edge Function error extraction;
- release-readiness diagnostics;
- direct-start safeguards;
- end-to-end preview smoke tests.

Expected files include:

- `src/hooks/useResidentCapabilities.ts`;
- `src/hooks/useConversationSession.ts`;
- `supabase/functions/conversation-runtime-v2/index.ts` where error codes are needed;
- a migration for a capability-readiness RPC/view if chosen;
- runtime and hook tests.

## 3. Deployment order

1. Apply any database migration introduced by PR C or PR B.
2. Deploy shared contract/runtime code where changed.
3. Deploy `conversation-runtime-v2` if structured error codes are added.
4. Deploy the frontend.
5. Regenerate or reopen affected Resident Experience drafts.
6. Publish a new Resident Experience contract.
7. Save and publish the normalized Procedure Canvas.
8. Publish or release the linked Service.
9. Start a fresh preview session.

Existing live sessions continue on their pinned contract version.

## 4. Migration and compatibility

### 4.1 Contract compatibility

Contract schema version 3 already supports:

- priorities;
- stages;
- groups and ordered `factKeys`;
- review configuration;
- acquisition metadata;
- editable values;
- completion presentation.

This increment should remain compatible with existing v1 and v2 contracts through the current normalizer. New submission-envelope metadata is additive and can be retained under `_authoring` or a new optional top-level field until a future schema version is necessary.

### 4.2 Canvas compatibility

On load:

- a valid existing `serviceSubmissionNode` is retained;
- a legacy generic citizen-form trigger is projected as a Service Submission node for Service-invoked Procedures;
- ordinary trigger nodes remain unchanged for manual, scheduled, webhook and system-event Procedures;
- save writes the normalized Canvas form.

### 4.3 Preview compatibility

Published Procedures without a compatible resident contract stop appearing in the preview suggestions. This is an intentional correction. Direct calls remain protected by runtime validation and return a structured readiness error.

## 5. Test pyramid

### Unit tests

- deterministic fact and group ordering;
- movement constraints;
- priority normalization;
- acquisition normalization;
- submission row projection;
- Service Submission node normalization;
- trigger serialization preservation;
- capability eligibility;
- Edge Function error extraction.

### Component tests

- journey sequence numbers and fixed events;
- move controls enabled and disabled correctly;
- Submission data tab displays acquisition, availability and mappings;
- Service Submission node content and restrictions;
- expandable Service Plan panels;
- actionable preview error state.

### Integration tests

- save reordered draft, reload and preserve order;
- publish new contract and observe matching preview order;
- Service submission invokes the pinned Procedure once;
- submission facts and evidence reach Procedure trigger payload;
- Create Autonomy Case receives the configured semantic mappings;
- capability without published contract is excluded.

### End-to-end acceptance journey: Damp & Mould Report v2

1. Open the Service Plan.
2. Expand Resident journey and see the exact proposed order.
3. Open the Resident Experience workspace.
4. Move an eligible hazard-description interaction earlier.
5. Confirm the emergency interaction cannot be moved later.
6. Inspect Submission data and see property, observations, vulnerability, evidence, appointment and contact values.
7. Publish a new contract.
8. Open the Procedure Canvas.
9. See `When Damp & Mould Report v2 is submitted` as the entry node.
10. See Create Autonomy Case as the first executable node.
11. Open View submission data from the entry node.
12. Start Preview Experience and complete the journey.
13. Review and edit an answer.
14. Submit once.
15. Confirm one Procedure execution, one idempotent Autonomy case and the expected completion response.

## 6. Definition of done

The suite is complete when all of the following are true:

- The actual runtime journey is visible and intelligible before publication.
- Eligible order changes persist and affect the next published version.
- Protected dependencies cannot be violated.
- The Service Submission node identifies the calling Service and pinned contract.
- The first executable Procedure action is unambiguous.
- The exact facts and evidence available at submission are visible to designers and mappable by downstream nodes.
- The Service Plan is consistently expandable and distinguishes proposed design from executable truth.
- A capability cannot appear runnable without a published invocation contract.
- Preview errors identify the missing readiness dependency.
- Existing live contract versions continue to run without migration breakage.

## 7. Rollback

Each implementation slice can be rolled back independently:

- PR A rollback restores the existing authoring UI without changing published contracts.
- PR B rollback leaves Canvas data containing an unknown additive node type; the client normalizer must therefore preserve a safe fallback presentation during the rollout window.
- PR C rollback restores the previous capability query, but the runtime remains authoritative and should continue to reject missing contracts.

Database migrations must be additive and reversible where practical. No migration may delete published invocation contracts or rewrite immutable Service releases.