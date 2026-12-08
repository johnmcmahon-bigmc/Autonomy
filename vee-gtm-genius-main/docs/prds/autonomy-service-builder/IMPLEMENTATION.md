# Autonomy Service Builder implementation map

**Updated:** 29 July 2026  
**Purpose:** Connect the PRD suite to delivery PRs without implying that foundational slices complete every end-to-end runtime requirement.

## Pull request map

| Pull request | PRDs advanced | Delivery status | Scope |
|---|---|---|---|
| #781 | 00 | Review | Persisted procedure metrics, removal of non-persisted Guidance, corrected cross-procedure selection, connector authoring consistency. |
| #782 | 00, 03 | Review | Human-readable Policy checks and removal of orchestration-only or non-executable conversation primitives from ordinary authoring. |
| #783 | 01, 06, 07 | Review | Versioned capability, access-policy, authentication-method, scoped assurance-claim and audit foundations. |
| #784 | 02, 04, 05 | Review | Generate a governed suggested procedure directly into an empty draft Procedure Canvas, with origin metadata and non-destructive application. |
| #785 | 06, 07 | Review, stacked on #783 | Internal runtime capability authorisation gateway with scope, identity, relationship, resource-binding and field-filter decisions. |
| #786 | 01, 10 | Review | Immutable governed service-release manifests, deterministic release gates and generated assurance scenarios. |
| #787 | 09 | Review | Durable parent/child execution links, resumable wait states and minimal cross-service context transfer. |

## Product capability coverage

### Implemented for review

- Canvas-first suggested procedure generation;
- generated Policy checks with explicit human-review branches;
- generation-run evidence and overwrite protection;
- deterministic capability-access and progressive-assurance policy model;
- service-specific resource binding;
- server-side field filtering decision gateway;
- cross-service transfer rules that reuse identity without transferring unrelated entitlement;
- immutable release-manifest and assurance scenario contracts;
- immediate authoring simplifications identified in issue #779.

### Remaining integration increments

The following are intentionally not represented as complete by the foundational PRs:

1. **Connector executor enforcement**  
   Call the runtime capability gateway before every protected Data Source and System Update operation, filter returned data before it reaches the resident runtime, and route `step_up`, `human_review` and `deny` outcomes.

2. **Dynamic Resident Experience step-up**  
   Reconcile each information-plan item against the effective access policy, issue approved identity or resource-binding interactions only when required, and retry the protected capability after a new scoped claim is established.

3. **Real child-procedure execution**  
   Replace the current Procedure Invocation trace marker with a child STAR execution using the durable execution-link and context-transfer contracts; suspend, continue or return to the parent according to configured behaviour.

4. **Real Ask Resident and escalation round-trips**  
   Use durable wait states to present typed interactions, suspend execution, resume from an answer or evidence item, and create an owned human task.

5. **Canvas regeneration and diff UI**  
   Compare upstream policy, capability, case and access versions, preserve manual or locked items, and apply accepted changes as a new Canvas draft.

6. **Service-release population and simulation**  
   Assemble release candidates from live artefacts, execute generated scenarios through the real STAR executor with safe connector doubles, and surface evidence in Releases, Assurance and XFlow.

7. **Residual PRD 00 refinements**  
   Rename the policy-analysis Resident Experience tab to Suggested resident facts, hide technical case property keys by default, and add publish-time validation for legacy unavailable node types.

## Recommended merge order

1. #780, PRD suite and this delivery map.
2. #781 and #782, immediate authoring clarity.
3. #783, capability and assurance contracts.
4. #785, runtime authorisation gateway.
5. #784, suggested Procedure Canvas generation.
6. #787, cross-service execution and wait-state contracts.
7. #786, governed release and assurance contracts.

PR #785 is intentionally stacked on #783. The remaining PRs are based on `main` and should be refreshed after preceding merges where GitHub identifies drift or overlapping generated types.

## Definition of programme completion

The programme is complete only when a service owner can:

1. select governed policy, case and system context;
2. generate a credible suggested procedure into Canvas;
3. review and edit it without losing local decisions;
4. prepare a minimum-sufficient Resident Experience;
5. move between services while preserving identity but not unrelated account entitlement;
6. exercise protected connector capabilities through deterministic runtime access enforcement;
7. simulate normal, safety, failure, review and cross-service routes;
8. publish one immutable release and observe it in XFlow.
