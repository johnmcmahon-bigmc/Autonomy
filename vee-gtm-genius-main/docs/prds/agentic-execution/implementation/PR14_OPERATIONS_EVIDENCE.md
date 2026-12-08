# PR 14 — Evidence Exports, Analytics and Operational Kill Switches

## Operational controls

Controls may apply to a workspace, Agent Contract or capability version. They can block new runs, block capability execution and cancel active runs. A reason is mandatory and every change is audited.

Database triggers enforce controls when an agent run or capability execution enters an active state. This means controls remain effective even if an older runtime function has not yet been redeployed.

`agent-operations` supports:

- list controls;
- set/expire a control;
- cancel one active run;
- list active runs;
- query daily operational metrics.

## Metrics

The security-invoker view reports runs, actions, capability calls, writes, credits, cost and average duration by day, contract and terminal status.

## Evidence export

`export-agent-evidence` creates a reproducible, hashed snapshot containing:

- run and exact contract version;
- actions and redacted inputs;
- events and material rationale;
- facts and provenance;
- approvals;
- external capability executions;
- integrity counts and exclusions.

Standard exports omit restricted events and special-category facts. Full-audit export requires operations-management permission.

## Deployment

1. Apply `20260803153000_agent_operations_evidence.sql`.
2. Deploy `agent-operations`.
3. Deploy `export-agent-evidence`.

## Operational requirement

Before enabling any production binding, test workspace, contract and capability suspension as well as active-run cancellation.
