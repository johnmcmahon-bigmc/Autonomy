# Service Authoring v2 implementation E — Case property formats

Implements delivery slice E from the Service Authoring v2 PRD suite.

## Delivered

- Adds first-class `email` and `phone` Case Property types.
- Adds optional `pattern`, business-facing `validationMessage`, and optional phone `defaultRegion` metadata.
- Case Type Designer can author Email/Phone fields, custom validation patterns/messages and preview validation before adding the property.
- Manual case creation renders semantic HTML `email` and `tel` inputs, reports field-level validation and prevents invalid submission.
- Shared client validation applies built-in Email/Phone rules and any custom Pattern.
- Server-side validation is authoritative at the `service_cases` persistence boundary, so staff UI writes, the `autonomy-cases` API/edge path, Procedure-created cases and direct service-role writes cannot persist invalid formatted values.
- Email/Phone values are trimmed at the persistence boundary while preserving display casing/formatting; phone numbers are never assigned an invented country code.
- Adds JSON Schema projection with `format: email` for Email and custom `pattern` support.
- Existing property types and historical case values are untouched; there is no automatic data migration.

## Deployment

1. Apply `supabase/migrations/20260808112000_case_property_email_phone_formats.sql`.
2. Deploy the frontend changes.
3. No edge-function redeploy is required: `autonomy-cases` already delegates case persistence to the database RPC/table boundary now protected by the shared trigger and validator.
