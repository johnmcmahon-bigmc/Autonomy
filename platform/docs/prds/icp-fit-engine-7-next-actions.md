# PRD 7 — ICP Fit Engine: Next Actions wired

**Status**: Draft
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 7 of 9 — depends on PRDs 1, 3, 4, 5, 6.

---

## Context

`/icp-fit-engine/actions` lists six prioritised improvements with CTAs ("Run validation", "Connect signal", "Create variant", etc.). All inert today. This PRD makes each CTA do the right thing and turns the list into a computed artefact that responds to the live state of the ICP.

## Goals

- Each Next Action CTA resolves to a real action: an agent run, a settings modal, or a deep link.
- The action list is **computed**, not authored: when a section's confidence rises above 80%, its "Validate" action disappears automatically.
- "Run all" enqueues every recommended-now action as a batch with a status pill on the overview.
- The overview's "Delta detected" card unifies with Next Actions so the user has one inbox.

## Non-goals

- A general task system. Next Actions are ICP-only.
- Custom rules. The set of action generators ships from a hand-curated list, not a UI.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Generation | Server-side function `compute_icp_next_actions(icp_id)` runs after every ICP write | Cheap; deterministic; no separate agent needed. |
| CTA routing | Each action stores `cta_type` (`enqueue_agent | open_modal | deep_link`) + `cta_payload jsonb` | Generic dispatch on the client. |
| Run-all | RPC `run_icp_actions_batch(ids[])` enqueues all `cta_type='enqueue_agent'` ones, surfaces the others as pending modals | Honest about what can be automated vs needs human input. |
| Overview integration | The Delta-detected card on `/icp-fit-engine` becomes a "Top action right now" card | Removes duplication between the two surfaces. |

---

## RPCs / functions

- `compute_icp_next_actions(p_icp_id)` — Postgres function; called by a trigger on `icp_fields`, `icp_sections`, `icp_evidence`.
- `run_icp_actions_batch(p_action_ids uuid[])` — enqueues agent runs, returns the batch id.

## React layer

- `useICPNextActions(icpId)` — list query.
- `ICPFitEngineActions.tsx`: render real list. Per-action CTA dispatches on `cta_type`. "Run all" calls the batch RPC.
- Overview's "Delta detected" panel rewritten as `<TopActionCard action={topAction} />`.

---

## Acceptance criteria

- [ ] At least 6 distinct action generators are implemented (validate committee, connect signal, create variant, score accounts, activate refinement, refresh website).
- [ ] Completing the underlying work makes the action disappear within 30s of the next trigger.
- [ ] Run all enqueues correctly and shows a status pill that updates as runs finish.
- [ ] No duplicate copy between overview and the actions page.

## Verification

- Raise a section's confidence above 80% via direct field edits; reload Next Actions; that section's validate action is gone.
- Click Run all on a workspace with 3 recommended-now actions; verify 3 new runs appear in Star Registry.
- Reload overview; "Top action right now" matches the top item in Next Actions.
