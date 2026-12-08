# PR 06 — Agent Contract Versioning and Publication

## Scope

Stores Outcome Agent contracts outside mutable canvas JSON, validates capability grants and creates immutable history for every material change.

## Persistence

Migration: `20260803130000_agent_contract_versioning.sql`

- `agent_contracts`: current draft/published state bound to organisation, service area, procedure release and canvas node.
- `agent_contract_versions`: immutable snapshots for create, update, validate, publish, suspend and retire actions.

## Publication rules

Publishing requires:

- valid contract shape;
- current enabled capability versions;
- authority no greater than certification;
- explicit scope, limits and completion definition.

Publishing creates a new version. Published versions are never overwritten. Editing returns the working record to draft while preserving the previous published snapshot.

## Edge Function

`agent-contracts` supports list, get, versions, diff, create, update, validate, publish, suspend and retire.

Permissions:

- `agent:contract:view`;
- `agent:contract:manage`;
- `agent:contract:publish`.

## Deployment

1. Apply `20260803130000_agent_contract_versioning.sql` after the capability-registry migration.
2. Deploy `agent-contracts`.

## Deferred

Runtime execution, simulation and approval resume are intentionally excluded.
