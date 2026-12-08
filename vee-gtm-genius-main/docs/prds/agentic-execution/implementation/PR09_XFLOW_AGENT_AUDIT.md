# PR 09 — Outcome Agent XFlow Audit

## Scope

Adds an expandable XFlow sub-timeline for one Outcome Agent node execution.

## Presentation

The parent row shows:

- objective;
- current status;
- action and write count;
- contract version;
- capability calls, credits and cost.

Each action shows:

- sequence and action type;
- status and authority;
- capability result summary;
- redacted inputs;
- material decision rationale;
- policy-control count;
- error or block reason.

The end state shows the structured outcome or escalation reason.

## Audit boundary

XFlow deliberately does not expose hidden model chain-of-thought. It displays concise, generated material rationale, permission decisions, controls, evidence references and external outcomes.

Restricted events and special-category facts remain governed by database RLS and are not rendered by this general timeline.

## Integration

`AgentXFlowTimeline` is designed to render beneath an `outcomeAgentNode` row using the existing execution ID and parent node ID. The final canvas/XFlow integration PR mounts it into the existing timeline.

## Deployment

No migration or Edge Function. Requires the PR 7 persistence migration.
