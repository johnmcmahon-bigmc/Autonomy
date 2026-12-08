# Service Builder 826–828 consolidation

This release is the authoritative consolidation of the work previously delivered through PRs #826, #827 and #828.

## Included product behaviour

### Explainable, business-facing Service Plans

- The Service Plan renders through `ServicePlanExperience`.
- Connector identifiers, system IDs and capability keys are not shown in the normal business view.
- System use is presented by recognisable system name and plain-English purpose.
- Technical connector/model content remains available behind **Technical details**.
- Every Service Plan section includes contextual help and **How Autonomy reached this**.
- The generation audit exposes source coverage, system coverage, quality assessment, prompts and final model output.
- Empty resident journeys are treated as a quality blocker.
- Empty decision recommendations cannot render as `{}`.

### Service screen visual framework

- Service child screens use stronger card boundaries, clearer nested surfaces and higher-contrast supporting text.
- Existing title typography, logos, navigation and Button variants remain unchanged.
- Service tabs remain horizontally scrollable on mobile.

### Icon-led channel selection

The Create Service journey uses the shared `ServiceChannelSelector` for:

- Web
- WhatsApp
- SMS
- Email
- Assisted service

Stored channel values remain unchanged.

## Build provenance

The frontend sets:

```html
<html data-service-builder-release="service-builder-826-828-consolidated">
```

This marker confirms that the deployed JavaScript bundle includes this consolidation release. It can be inspected in browser developer tools.

## Database migration

The following migration is required for the Service Architect v2 generation-evidence fields:

```text
supabase/migrations/20260803214500_service_architect_v2_explainability.sql
```

Apply it before deploying the updated Edge Function.

If the migration was already applied when PR #826 was deployed, do not recreate or rename it; confirm it appears in Supabase migration history.

## Edge Function

Redeploy:

```text
design-autonomy-service
```

The function writes the generation-evidence columns introduced by the migration and uses prompt version:

```text
autonomy-service-architect-v2
```

Existing secrets remain unchanged:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `LOVABLE_API_KEY`
- optional `SERVICE_DESIGN_MODEL`

## Frontend deployment

Deploy the frontend after merging this PR. The frontend deployment is necessary even when the migration and Edge Function were deployed previously, because the business-facing renderer and visual framework run in the browser.

## Required smoke test

1. Confirm the page HTML has `data-service-builder-release="service-builder-826-828-consolidated"`.
2. Open a Service and regenerate its Service Plan.
3. Confirm the Systems section heading is **How systems support the service**.
4. Confirm MRI Housing and GOV.UK Notify appear as plain-English cards.
5. Confirm connector IDs, system UUIDs and capability keys are absent from the normal view.
6. Open **Technical details** and confirm the raw model data remains available there.
7. Open **How Autonomy reached this** and confirm the explanation is available.
8. Confirm the Create Service dialog uses icon-led channel options.
9. Confirm the Service screens have clear card boundaries and high-contrast supporting text.
