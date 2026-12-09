# PRD 3 — ICP Fit Engine: Generation Agent

**Status**: Draft
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 3 of 9 — depends on PRDs 1 (persistence) and 2 (wizard activates).

---

## Context

The Analysis step in the wizard is a 6-second `setTimeout` ticker that pretends to think. After PRD 2 Activate is a real action; PRD 3 makes the consequence real too. We introduce the **ICP Generation Agent**: an asynchronous worker that reads the draft's evidence (website, uploaded docs, CRM closed-won + closed-lost via the consolidated CRM integration from PRD 0), runs the structured prompt drafted in §9 of the original ICP Fit Engine PRD, and writes a fully-populated ICP into the tables PRD 1 created.

The agent runs server-side; the wizard listens for progress events over a Supabase realtime channel and shows real per-step status.

---

## Goals

- Activate produces a populated ICP within ~60 seconds for a workspace with HubSpot connected and one uploaded sales deck.
- Every section of the generated ICP includes evidence, confidence, and reasoning per the canonical type model.
- The Analysis step shows real progress: "Reading website…", "Analysing closed-won deals…" etc., with elapsed time and live insights.
- Failure paths are honest: the draft survives, the user can retry, the failure is logged.

## Non-goals

- Real-time co-editing of the generated ICP.
- A "regenerate just this section" affordance — covered by PRD 8 (delta refresh).
- Tuning prompt quality across industries. Initial prompt is the §9 one; tuning is a follow-on.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Where the agent runs | New Vee Star (agent) of type `system`, executed by the existing star-runtime | Re-uses retry, telemetry, and observability. No new infra. |
| Streaming progress | Supabase realtime on `icp_generation_events` table | Same pattern other pages already use; no websockets to invent. |
| Evidence inputs | Website fetch via existing scraper, uploaded docs from new `icp_uploads` storage bucket, CRM data via `useIntegrations` adapter | Each input is its own micro-step in the agent flow. |
| Model | Claude Opus 4.7 (1M context) with prompt caching | Sections + evidence map fit in cache easily; subsequent re-generations cheap. |
| Output shape | Structured JSON validated against `ICPFitEngine` TS type before write | Refuses to persist a partial/corrupt run. |

---

## Schema additions

- `icp_generation_runs`: `id`, `draft_id`, `icp_id`, `status` (`queued | running | succeeded | failed`), `started_at`, `finished_at`, `error_message`, `prompt_tokens`, `completion_tokens`, `cost_cents`.
- `icp_generation_events`: `id`, `run_id`, `step_name`, `step_status` (`pending | running | done | failed`), `live_insight` text (nullable), `created_at`.
- New storage bucket `icp-uploads` for wizard file uploads, RLS-keyed to product_id.

## RPCs / edge functions

- `enqueue_icp_generation(draft_id)` — internal, called by `start_icp_generation` from PRD 2.
- Edge function `icp-generation-agent` — the worker. Reads draft, fetches inputs, calls Claude, writes events, persists final ICP.

## React layer

- Wizard Step 3 subscribes to `icp_generation_events` for the active run id and renders real per-step status.
- "Live insight" chip on the right rail comes from the latest `live_insight` event.
- On `status='succeeded'`, wizard auto-advances to Step 4 (Review) with real data.
- On `status='failed'`, show retry CTA + the error message.

---

## Acceptance criteria

- [ ] Activate enqueues a generation run within 1 second.
- [ ] Wizard shows live step progress sourced from realtime events, not setTimeout.
- [ ] A successful run writes ≥1 ICP, ≥8 sections, ≥40 fields, ≥1 scoring model, ≥7 scoring dimensions.
- [ ] Review step (Step 4) shows the real generated content.
- [ ] A simulated agent failure (kill the worker mid-run) leaves draft intact, surfaces retry CTA.
- [ ] Cost is logged in `icp_generation_runs.cost_cents`.

---

## Verification

- Run a real generation against a test workspace with HubSpot connected; confirm `icp_fit_engines.confidence_score > 0.5` and every section has at least one field.
- Force a failure (revoke HubSpot mid-run); confirm retry works and surfaces the error.
- Compare cost of a cold vs warm-cache regeneration; warm should be ≤30% of cold.
