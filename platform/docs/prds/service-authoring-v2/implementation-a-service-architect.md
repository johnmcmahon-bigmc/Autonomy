# Service Authoring v2 implementation A — Service Architect

Implements delivery slice A from the Service Authoring v2 PRD suite.

## Delivered

- Pins Service Architect to `openai/gpt-5.6-sol` for both initial generation and corrective review.
- Removes `SERVICE_DESIGN_MODEL` override and does not introduce a cheaper fallback.
- Adds linked Procedure invocation contracts to Service Builder context and the generation input manifest.
- Makes required Procedure inputs authoritative design inputs.
- Removes arbitrary resident-component-count and heuristic percentage readiness gates.
- Adds deterministic, actionable readiness findings for Procedure input mappings, duplicate semantic keys, staff-only resident asks, missing retrieval sources, unreadable governing sources, unselected connectors, unsourced deadlines, missing review/completion boundaries and protected values before verification.
- Retains exact prompts, model identity, source/system coverage and revision count as generation provenance.

## Deployment

1. Apply `supabase/migrations/20260808093000_service_architect_procedure_context.sql`.
2. Redeploy `design-autonomy-service`.
3. Confirm the existing AI gateway secret is available; no `SERVICE_DESIGN_MODEL` setting is used by this flow after this change.
