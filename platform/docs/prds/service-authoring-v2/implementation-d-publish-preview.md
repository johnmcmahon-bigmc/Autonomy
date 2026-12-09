# Service Authoring v2 implementation D — Publish to Preview

Implements delivery slice D from the Service Authoring v2 PRD suite.

## Delivered

- Replaces hard-coded Assurance/scenario publication gates with deterministic Service Authoring readiness checks.
- Adds an immutable `preview` release state that is distinct from the live/published Service.
- Compiles any ready Resident Experience draft into its immutable Procedure invocation contract before the Service Preview manifest is hashed.
- Validates outcome, readable governing material, Service Designer blockers, primary Procedure trigger, Canvas, invocation-contract structure, semantic submission outputs, duplicate keys, required input mappings, retrieval sources, common condition references, protected values before verification, required connectors and required write capabilities.
- Pins the latest completed Service Designer generation, model, prompt version, revision count and explanation into the immutable release manifest.
- Groups blockers by canonical authoring tab and provides direct navigation from Publish to Preview.
- Shows Preview release version/hash and an immediate Open Preview action after successful publication.
- Preview publication does not change the live Service pointer or mark the Service live.

## Deployment

1. Apply `supabase/migrations/20260808103000_service_authoring_v2_publish_preview.sql`.
2. Deploy the frontend changes.
3. No edge-function redeploy is introduced by this slice.
