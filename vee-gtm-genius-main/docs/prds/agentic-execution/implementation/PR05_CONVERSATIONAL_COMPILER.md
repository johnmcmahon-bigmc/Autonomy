# PR 05 — Conversational Agent Contract Compiler

## Scope

Turns a plain-English outcome briefing, available certified capabilities and policy controls into a proposed draft Agent Contract and “Autonomy understands” summary.

The compiler is advisory. It cannot publish, certify capabilities or grant live write authority.

## Safety model

Server clamps are applied after any model response:

- immutable organisation, service area and procedure release scope;
- current-case binding;
- only supplied capabilities may appear;
- authority cannot exceed capability certification and risk;
- `perform` is never proposed;
- `maxWrites` remains zero;
- policy control bindings and core boundaries cannot be removed;
- output status is always `draft`.

If the AI gateway is unavailable or returns invalid JSON, a deterministic conservative proposal is returned.

## Edge Function

`compile-agent-contract`

Requires `agent:xflow:create` in the workspace. It receives the objective, exact scope identifiers, capability definitions and policy controls. It returns:

- summary;
- proposed contract;
- capability rationale;
- material questions;
- warnings;
- generation mode.

## Deployment

Deploy `compile-agent-contract`. No migration is introduced.

## Deferred

- Persisting and publishing contracts.
- Executing the contract.
- Simulation and evaluation.
- Autonomous write authority.
