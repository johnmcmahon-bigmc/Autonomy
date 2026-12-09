# PRD 6 — ICP Fit Engine: Powered-agent wiring

**Status**: Draft
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 6 of 9 — depends on PRDs 1 and 3.

---

## Context

`/icp-fit-engine/agents` shows seven cards (ABM Account Builder, Persona Generator, Messaging House Builder, Pipeline Review Analyst, Battlecard Generator, Outbound Sequence Agent, ICP Refinement Analyst). Each card has hand-written status, expected-value strings, and inert Activate / Manage buttons. This PRD wires the cards to real agents in the [Star Registry](../../src/pages/StarRegistry.tsx).

## Goals

- Each card joins to a real `stars` row by stable `agent_id`.
- Status (`active | available | paused`) reflects reality.
- Activate enqueues a real run; Manage navigates to `/star-registry/{starId}`.
- Expected-value text becomes a computed metric from the last 30 days of runs.
- New cards appear automatically when a new ICP-tagged agent is added to the Star Registry.

## Non-goals

- Building any new agents. The cards point at existing or PRD-3/5/8 agents.
- A bulk "activate all" workflow. Phase 2 follow-on.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Join table | `icp_powered_agents (icp_id, agent_id, fields_used)` | Allows per-ICP agent overrides if needed later. |
| Discovery | `stars` rows tagged with `meta.poweredBy.includes('icp')` are auto-included | Zero-touch onboarding of new agents. |
| Expected-value source | Materialised view `icp_powered_agent_metrics` computed nightly | Cheap reads; matches dashboard patterns. |
| Activate UX | Enqueue + toast; route to Star Registry detail to watch progress | Keeps the Fit Engine page focused. |

---

## Schema

- `icp_powered_agents` already in PRD 1; PRD 6 fills it with seeded rows for the 7 canonical agents.
- View `icp_powered_agent_metrics`: `agent_id, last_run_at, runs_30d, success_rate_30d, avg_value_metric`.

## React layer

- `useICPPoweredAgents(icpId)` — join across `icp_powered_agents`, `stars`, `icp_powered_agent_metrics`.
- `ICPFitEngineAgents.tsx`: drop seeded array, render from hook. Activate calls existing star-execution mutation. Manage uses `<Link to={`/star-registry/${agent.agent_id}`}>`.

---

## Acceptance criteria

- [ ] All 7 canonical cards resolve to a real `stars` row.
- [ ] Status badge reflects the live `stars.status`.
- [ ] Activate launches a run and the new run is visible in `/star-registry`.
- [ ] Manage navigates to the correct detail page.
- [ ] Adding a new `stars` row with `meta.poweredBy=['icp']` makes a new card appear without code change.

## Verification

- Pause the Persona Generator agent in Star Registry; reload `/icp-fit-engine/agents`; card flips to "Paused".
- Activate Battlecard Generator from the Fit Engine card; verify a run appears in the Star Registry within 5 seconds.
- Add a stub `stars` row tagged for ICP; card appears.
