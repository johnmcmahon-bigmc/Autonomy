# PR 08 — Read-only Outcome Agent Orchestrator

## Scope

Adds the first plan-observe-adapt loop. It executes only published contracts and certified read capabilities. It cannot call System Update, Delivery, Payment or Asset capabilities and always reports zero writes.

## Runtime sequence

1. Authenticate and verify workspace execution permission.
2. Load the exact published Agent Contract version.
3. Resolve enabled capability definitions and reject stale or non-read-ready grants.
4. Snapshot immutable scope, capabilities and controls into `agent_runs`.
5. Select one next action.
6. Re-authorise it against the allow-list.
7. Read an approved ancestor output or control snapshot.
8. Persist the action, observation and event.
9. Replan, complete or escalate within configured budgets.
10. Return a structured parent-node result.

## Budgets

The runtime enforces maximum actions, calls, duration and consecutive errors. It never accepts a model-selected organisation, case, capability version or authority level.

## Model behaviour

The model returns one structured decision. Invalid output or gateway failure uses a deterministic fallback. The server always revalidates the selected capability.

## Current adapter scope

This first runtime reads:

- approved ancestor node output already present in the current execution;
- the immutable control snapshot bound to the contract.

Direct connector reads remain disabled until each adapter is executable and certified.

## Deployment

Deploy `outcome-agent-runtime` after migrations from PRs 2, 6 and 7 and after `agent-contracts` is live.

No migration is introduced.

## Deferred

- Star executor dispatch into this function.
- Human pause/resume.
- Simulation.
- Propose and perform capabilities.
