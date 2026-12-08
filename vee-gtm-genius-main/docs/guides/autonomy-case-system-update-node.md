# Autonomy case creation in Procedure Canvas

The Autonomy **System Update** node creates a durable, typed case from data produced earlier in a public-service procedure.

## Service-scoped catalogue

The node never contains hardcoded case types. When it is opened from a service procedure, the Canvas sends the procedure's `service_area_id` to `list_published_case_types_for_service`.

The database returns only case types that:

- belong to that service area and organisation;
- are enabled;
- have a published version;
- are visible to the signed-in organisation member.

This means a Housing procedure downloads Housing case types only. A Planning procedure independently receives Planning case types only.

## Configuration sequence

1. Add **Autonomy → System Update** to a procedure.
2. Select the published case type from the live service-scoped list.
3. Map the case title and optional common case fields.
4. Map every required property generated from the selected published case-type schema.
5. Use an upstream variable, a fixed value, or a text template containing variables.
6. Save with **Preview only** enabled for the first execution.
7. Inspect the validated payload in XFlow, then disable Preview only to create cases.

Only ancestor nodes are offered in the variable picker. A mapping may also address a nested path manually, for example:

```text
{{datasource.property_lookup.property.address}}
{{triage.immediate_danger}}
```

## Version safety

The node stores the selected case-type ID, published version ID and schema hash. If that published version is replaced, the existing selection becomes invalid and the service designer must review the new schema and mappings. The procedure does not silently inherit changed case fields.

At execution time the runtime verifies that the selected case type:

- is still enabled;
- still belongs to the same service area and organisation;
- still has the selected published version;
- still has the expected schema hash.

## Runtime action

A live execution calls the first-party `autonomy-cases` connector with `CreateCase`. The payload includes:

- service area and case type;
- mapped title, summary, priority and initial status;
- mapped typed properties;
- optional party, location and reference values;
- execution and node provenance;
- an idempotency key based on the execution and node IDs.

The created case and reference are returned as node outputs for downstream procedure steps.