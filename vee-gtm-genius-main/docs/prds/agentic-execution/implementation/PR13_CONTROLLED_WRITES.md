# PR 13 — Idempotent Controlled Writes and Perform + Notify

## Scope

Adds the first external-effect executor. It operates only through explicit internal capability bindings and never accepts a model-selected URL, Edge Function or connector operation.

## Execution prerequisites

All of the following are required:

- published Agent Contract;
- capability grant with `perform`, or a recorded approved Gatekeeper action;
- exact current capability version;
- enabled `autonomous_ready` certification;
- effect of `write` or `communicate`;
- idempotency certification;
- enabled internal binding for the exact version;
- mandatory dry-run support where declared;
- immutable execution scope;
- unique idempotency key.

## Binding model

`agent_capability_bindings` maps one certified capability version to a named internal Edge Function and operation. Bindings are service-managed and disabled by default.

This keeps existing connector and node implementations reusable while preventing the model from selecting arbitrary execution targets.

## Execution ledger

`agent_capability_executions` records request hash, dry-run result, external result/reference, rollback reference, notification result and failure details.

A repeated idempotency key with the same request returns the existing result. The same key with a different payload fails.

## Perform + notify

A successful write may invoke a separately granted, certified, idempotent communication capability. Notification failure is recorded against the capability execution; the original external write is never retried merely to resend a notification.

## Deployment

1. Apply `20260803150000_agent_controlled_writes.sql`.
2. Deploy `execute-agent-capability`.
3. Configure and explicitly enable capability bindings only after adapter-specific integration tests.

No bindings are seeded automatically.
