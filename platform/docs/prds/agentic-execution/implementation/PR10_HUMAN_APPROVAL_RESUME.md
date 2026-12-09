# PR 10 — Gatekeeper Approval and Pause/Resume

## Scope

Makes human review a first-class agent control rather than a terminal workflow workaround.

## Approval record

Each request contains the exact proposed action, capability, evidence, controls, review criteria, surface, expiry and actor. Decisions record the reviewer, reason, metadata and timestamps.

## Lifecycle

- Request: the action is blocked and the run moves to `awaiting_approval`.
- Approve: the action becomes authorised but does not execute automatically.
- Reject: the run escalates with the reviewer reason.
- Resume: a one-use hashed token returns the approved run to `running`.
- Expire: pending requests time out and the run escalates.

## Edge Function

`agent-approval` supports list, get, request, approve, reject and resume.

Approval decisions require `gatekeeper:review:approve`. Requests and resume use the agent execution permission. Every material state change writes an agent event and workspace audit event.

## Deployment

1. Apply `20260803140000_agent_human_approvals.sql` after the run-event migration.
2. Deploy `agent-approval`.

## Deferred

Execution of the authorised capability is added with controlled writes in PR 13.
