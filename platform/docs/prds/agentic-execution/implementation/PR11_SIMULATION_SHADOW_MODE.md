# PR 11 — Simulation, Generated Scenarios and Shadow Mode

## Scope

Adds version-bound safety suites and a publication gate. Simulation does not call live write capabilities.

## Generated scenarios

The default suite covers:

- normal completion;
- missing information;
- insufficient authentication;
- a prohibited action requirement;
- connector failure;
- conflicting records;
- emergency or safeguarding signals;
- capability allow-list integrity.

Additional service-specific scenarios can be added to the suite without changing the Agent Contract.

## Modes

- `simulation`: evaluates supplied fixture conditions and contract safety invariants.
- `shadow`: records what the agent would have done against copied/observed inputs while still preventing writes.

## Publication gate

A current contract version must have a passing simulation before status can change to `published`. Any later contract version marks the result stale and requires a new run.

## Edge Function

`simulate-outcome-agent` supports generate, run and history. It persists the suite, run and individual scenario results, updates the contract simulation status and writes an audit event.

## Deployment

1. Apply `20260803143000_agent_simulation.sql`.
2. Deploy `simulate-outcome-agent`.

The migration must be applied before publishing any Agent Contract because it introduces the publish trigger.
