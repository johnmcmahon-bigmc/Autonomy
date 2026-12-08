# PRD 8 — ICP Fit Engine: Refinement Analyst & delta apply

**Status**: Draft
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 8 of 9 — depends on PRDs 1, 3, 5.

---

## Context

`/icp-fit-engine/refresh` shows a static 6-change set today. The original PRD (§10) calls for an **ICP Refinement Analyst** — a scheduled agent that continuously compares the latest evidence to the current ICP and proposes targeted change sets. This PRD makes that loop real.

The agent uses the delta-refresh prompt drafted in §10 of the original PRD: it does not regenerate the whole ICP, only proposes deltas with explicit reasoning, evidence, confidence impact, and downstream-agent implications.

## Goals

- A new closed-won or closed-lost deal triggers a refinement run within 5 minutes. The agent decides whether the evidence is material enough to propose changes.
- Proposed change sets land in `icp_delta_changesets` with per-change rows in `icp_delta_changes`.
- The user can accept or reject individual changes inline. "Activate ICP" applies all accepted changes and stamps a new ICP version.
- Locked fields (PRD 4) are never proposed for change.
- Rejected changes are tombstoned and won't be re-proposed unless the evidence strengthens materially.

## Non-goals

- Auto-applying changes without human review. Defaults to human-in-the-loop.
- Variant suggestions are flagged but not auto-created — that's an explicit user choice.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Trigger model | Scheduled daily + event-triggered on deal-stage changes in connected CRMs | Catches both ambient drift and specific signals. |
| Apply unit | Per-change accept/reject + bulk apply | Mirrors the original PRD §10 expectation; gives users granular control. |
| Versioning | Snapshot the current ICP into `icp_fit_engine_versions` before apply | Lets us roll back if a change set degrades fit. |
| Tombstoning | `icp_delta_changes.decision='rejected'` with `decided_at` and a content hash; agent skips proposals that match a tombstone unless `confidence_delta > 2× previous` | Prevents nagging the user with the same rejected change. |

---

## RPCs / agents

- New Star: **ICP Refinement Analyst**. Inputs: current ICP, latest evidence, decision history. Output: proposed `icp_delta_changesets` row + N `icp_delta_changes` rows.
- `propose_icp_delta(p_icp_id)` — RPC that enqueues a refinement run (manual trigger).
- `apply_icp_delta(p_changeset_id)` — applies accepted changes, snapshots current version, bumps `icp_fit_engines.version`.
- `decide_icp_change(p_change_id, p_decision)` — single-change accept/reject.

## React layer

- `useICPDelta(icpId)` — current pending change set + history.
- `ICPFitEngineRefresh.tsx`: replace seeded `delta` with hook data. Per-change Review buttons call `decide_icp_change`. "Activate ICP" calls `apply_icp_delta`.
- New `RefinementHistoryDrawer` accessible from the page header to inspect past change sets and roll back.

---

## Acceptance criteria

- [ ] A simulated new closed-won deal produces a refinement run within 5 minutes for a workspace with HubSpot connected.
- [ ] Locked fields are never proposed for change (verified via test field).
- [ ] Accept changes ↑ ICP confidence and don't touch unaccepted ones.
- [ ] Apply snapshots the previous version into `icp_fit_engine_versions`.
- [ ] Rejecting a change tombstones it; re-running the agent on the same evidence doesn't re-propose.
- [ ] Rolling back to the previous version via the history drawer restores prior values.

## Verification

- Insert a fake closed-won deal via Supabase studio; observe a refinement run trigger and changes proposed within 5 min.
- Reject a change; re-run refinement on the same data; verify the change is not re-proposed.
- Roll back via the history drawer; verify field values revert.
