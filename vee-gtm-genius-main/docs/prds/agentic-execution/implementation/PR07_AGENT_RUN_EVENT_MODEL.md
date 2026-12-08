# PR 07 — Agent Run, Action, Event and Fact Model

## Scope

Introduces invocation-level persistence beneath an Outcome Agent node. The existing `node_executions` row remains the parent DAG record; repeated capability calls are recorded independently and never overwrite one another.

## Tables

- `agent_runs`: one bounded sub-run per parent node execution.
- `agent_actions`: ordered proposed, authorised, executed, blocked or failed actions.
- `agent_events`: append-only XFlow and evidence timeline.
- `agent_facts`: sourced working facts with sensitivity and supersession.

## Audit principles

- The published contract, capability set and controls are snapshotted at start.
- Proposed arguments and permission decisions are retained separately from observations.
- Rationale is a concise material explanation, not hidden chain-of-thought.
- Restricted events and special-category facts are not exposed through general member RLS.
- Repeated capability calls use sequence numbers and distinct action IDs.
- Idempotency keys are unique inside one run.

## Deployment

Apply `20260803133000_agent_run_event_model.sql` after Agent Contract versioning.

No Edge Function is introduced. The read-only orchestrator in PR 8 will write these records.
