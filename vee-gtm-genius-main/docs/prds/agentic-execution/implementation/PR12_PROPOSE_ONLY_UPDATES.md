# PR 12 — Propose-only System Update Capabilities

## Scope

Allows an Outcome Agent to prepare and validate a transaction plan from a configured System Update node without executing the external write.

## Design

Each configured System Update node may publish a draft capability containing:

- provider, action and object;
- typed input/output schemas;
- risk, sensitivity and authentication requirements;
- dry-run, idempotency and reversibility metadata;
- explicit `propose` authority.

Discovery never certifies the capability.

## Proposed transaction

The output includes the mapped payload, validation result, warnings, approval requirement and `executable: false`.

Warnings are mandatory where dry-run support or idempotency is absent. Every proposal requires approval in this phase, even if the capability later becomes autonomous-ready.

## Deployment

No migration or Edge Function. These adapters are consumed by simulation, Gatekeeper and the controlled-write executor in PR 13.
