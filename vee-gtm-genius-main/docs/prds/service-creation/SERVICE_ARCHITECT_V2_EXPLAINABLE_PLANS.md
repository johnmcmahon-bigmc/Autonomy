# Service Architect v2 — Explainable, business-facing service plans

## Problem

The first Service Architect release exposed model-shaped objects directly in the Service Plan. Connector IDs, capability keys and JSON objects appeared in business-facing cards, while the generation record did not retain the exact prompts or enough evidence to explain why an output had been proposed.

The generation contract also accepted technically valid but operationally weak plans, including a resident-facing service with no resident interactions.

## Product changes

- Service Plan cards now render plain-English business meaning first.
- Technical connector and capability data remains available through an animated disclosure.
- Every card has contextual help aligned to the right of its title.
- Each card includes a **How Autonomy reached this** disclosure.
- A plan-level audit view shows source and system coverage, quality checks, prompts, model version and final technical output.
- Empty resident experience is shown as a blocking quality issue.
- Empty recommendation objects can no longer appear as `{}`.
- **Needs governance** becomes **Send for governance decision**, with an explanation of when it should be used.

## Generation changes

Service Architect prompt version `autonomy-service-architect-v2`:

- injects Autonomy as a native case, task, timer, decision, evidence and audit system;
- requires every governing source and selected system to be used or explicitly ruled out;
- requires plain-English labels alongside technical references;
- requires an acquisition method for every fact;
- requires a complete resident journey for resident-facing services;
- requires section-level evidence and rationale;
- performs a deterministic quality assessment;
- automatically makes one corrective model pass when the first plan is below threshold or has blocking issues;
- marks incomplete plans not ready.

## Persistence

Apply:

```text
20260803214500_service_architect_v2_explainability.sql
```

The migration adds exact prompts, raw response, explanation, quality score, quality issues, source coverage, system coverage and revision count to `autonomy_service_generation_runs`.

## Edge Function

Redeploy:

```text
design-autonomy-service
```

The migration must be applied before the updated function handles a generation request because the function writes the new evidence columns after completing the canonical service-plan transaction.

Existing secrets remain unchanged:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `LOVABLE_API_KEY`
- optional `SERVICE_DESIGN_MODEL`

## Smoke tests

1. Link all three governing documents.
2. Add MRI Housing and GOV.UK Notify; confirm Autonomy is included automatically.
3. Generate a service plan.
4. Confirm the plan shows business language rather than connector JSON.
5. Open each help icon.
6. Open **How Autonomy reached this** and **Technical details**.
7. Confirm the plan-level audit displays all three sources and all three systems.
8. Confirm the exact system and user prompts are available.
9. Confirm a plan with no resident interactions is marked as needing further work.
10. Confirm an empty decision recommendation cannot be accepted and can be sent for governance.
