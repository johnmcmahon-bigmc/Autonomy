# Hazard Case Management migration runbook

## Purpose

Migrate the existing Made Tech Hazard Case Management product into the generic Autonomy case platform without introducing hazard-specific columns into the core case model.

## Preconditions

1. Merge and deploy the case core, case type, connector, caseworker and XFlow PRs in order.
2. Confirm the target service area has `domain = housing` or slug `housing`.
3. Publish the governing Housing policy pack and verify the target procedures.
4. Take a source-system backup and agree a rollback point.
5. Confirm data-retention, special-category data and evidence-transfer arrangements.

## Package installation

The migration calls `seed_housing_hazard_case_type` for existing Housing service areas. For a later Housing service area, run:

```sql
select public.seed_housing_hazard_case_type('<service-area-uuid>', '<administrator-id>');
```

This creates a published `housing-hazard` case type with typed properties, a configurable workflow, layouts and example statutory deadline definitions. Review and version the package before production use; the seed is a platform starting point, not legal sign-off.

## Source mapping

The import endpoint accepts batches of up to 500 records. Each source record should include:

- stable source case ID;
- existing case reference where it must be preserved;
- title and summary;
- source status;
- resident or party reference;
- property or location reference;
- reported timestamp;
- generic `properties` matching the published Housing Hazard schema;
- mapping warnings.

Evidence binaries are migrated separately through the evidence service; the case import should include stable evidence references only after successful transfer.

## Dry run

Invoke `import-hazard-cases` with `mode: dry_run`.

Review:

- source count;
- mapped count;
- status mappings;
- unmapped fields;
- warnings;
- invalid properties;
- duplicate references;
- missing residents, properties or evidence;
- deadline differences.

The dry run writes only migration-run and migration-row diagnostics, not cases.

## Commit import

Invoke the same endpoint with `mode: commit` after sign-off. Case creation is idempotent using:

```text
hazard-import:<source-system>:<source-case-id>
```

A retry therefore returns the existing case rather than creating a duplicate.

## Reconciliation

For each run, reconcile:

- source records;
- mapped records;
- cases created;
- cases updated during a delta run;
- skipped records;
- errors;
- target references;
- source-to-target IDs;
- evidence count;
- open deadline count;
- status distribution;
- assignment distribution.

Do not discard errored or unmapped rows. Correct the mapping and re-run using the same stable source IDs.

## Dual operation

Before cutover:

1. Keep the current Hazard Case Management application authoritative.
2. Import a representative cohort into staging.
3. Validate case lists, case detail, deadlines, evidence, tasks and XFlow.
4. Run a controlled production cohort.
5. Compare old and new records daily.
6. Freeze old writes or establish a final delta window.
7. Import the final delta.
8. Switch resident, staff and procedure routes.
9. Retain the old application read-only until operational acceptance.

## Rollback

Rollback does not delete migrated cases. Disable new procedure routes, restore the old application as the write authority and mark the migration run cancelled or failed. Retain the target cases and mapping rows for audit and reconciliation.

## Deployment note

The `import-hazard-cases` edge function is internal-only. Deploy it with the standard Supabase function pipeline and configure `AUTONOMY_INTERNAL_KEY` where service-role authentication is not used. Never expose it directly to a browser client.
