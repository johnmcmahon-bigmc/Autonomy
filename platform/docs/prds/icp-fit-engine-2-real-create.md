# PRD 2 — ICP Fit Engine: Real Create wizard

**Status**: Draft
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 2 of 9 — depends on PRD 0 (consolidated CRM card) and PRD 1 (persistence).

---

## Context

After PRDs 0 and 1, the Create wizard at `/icp-fit-engine/create` has clean UI and a real database underneath it — but the wizard itself still stores everything in `useState`. Refreshing the page wipes the form. The Activate button at the end of Step 5 just routes home. The Analysis step is still a fake `setTimeout` ticker.

This PRD makes the wizard a real product: drafts persist, mid-flow refreshes restore state, and Activate fires the generation pipeline that PRD 3 builds. The Analysis step's fake ticker stays in this PRD — PRD 3 replaces it with real agent progress events.

---

## Goals

- The wizard is **resumable**. Close the tab mid-Step 3, come back, land on the same step with the same inputs.
- Activate has a real consequence: it writes the draft, creates an `icp_fit_engines` row (or marks an existing one as "regenerating"), and routes home where the user can see status.
- Continue gating is real: the user can't advance with zero evidence sources or with no activation toggles selected.

## Non-goals

- The actual generation pipeline (PRD 3).
- File upload to storage. Uploads remain in-memory; PRD 3 wires real file persistence when the agent needs the bytes.
- Multi-user collaboration on a draft.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Where the draft lives | New table `icp_fit_engine_drafts` keyed by `(product_id, created_by)` | One open draft per user per product. Avoids resume ambiguity. |
| Auto-save cadence | Debounced 1.5s after any input change | Matches the rhythm in existing Vee form pages (e.g. ICP classic). |
| Activate effect | RPC `start_icp_generation(draft_id)` — creates/locks the `icp_fit_engines` row to `status='regenerating'` and enqueues an agent run | Lets the overview screen show a "regenerating…" state without polling. |
| File uploads | Stay client-side in PRD 2; carry blob refs into the draft | PRD 3 needs real storage. Doing both in one PR doubles the surface. |

---

## Schema additions

- `icp_fit_engine_drafts`: `id`, `product_id`, `created_by`, `current_step` (smallint), `payload jsonb` (the `CreateICPDraft` shape from `src/types/icpFitEngine.ts`), `created_at`, `updated_at`. Unique index on `(product_id, created_by) WHERE submitted_at IS NULL`.
- `icp_fit_engines.status`: extend enum with `'regenerating'`.

## RPCs

- `upsert_icp_draft(p_product_id, p_step, p_payload jsonb) returns icp_fit_engine_drafts`
- `start_icp_generation(p_draft_id uuid) returns icp_fit_engines` — flips engine status, enqueues agent run (queue name set in PRD 3).

## React layer

- New `useICPFitEngineDraft(productId)` hook — TanStack mutation for upsert, query for the current draft.
- `ICPFitEngineCreate.tsx`:
  - Move all form state to the draft hook.
  - On mount, hydrate from `data.current_step` and `data.payload`.
  - Debounce upsert via `useDebouncedCallback`.
  - Continue button enabled state derives from the same validators that gate the upsert.
  - Activate calls `start_icp_generation` then routes to `/icp-fit-engine` where a status banner reads "Vee is regenerating your ICP…" (banner ships in PRD 3 with real status; PRD 2 just shows the static label).

---

## Acceptance criteria

- [ ] Opening a fresh wizard creates a draft row immediately. Subsequent visits return the same draft.
- [ ] Typing in any input persists within 2 seconds (verified in Supabase studio).
- [ ] Closing the tab mid-wizard and reopening at `/icp-fit-engine/create` restores the exact step and form values.
- [ ] Continue is disabled on Step 1 if zero sources are selected and on Step 5 if zero activations are toggled.
- [ ] Activate flips `icp_fit_engines.status` to `'regenerating'` and routes home.
- [ ] Overview page shows the static "regenerating…" banner when status is `'regenerating'`.

---

## Verification

- Open the wizard, fill Step 1 and Step 2, hard refresh. Inputs return. Step is preserved.
- Insert a row into `icp_fit_engine_drafts` via Supabase studio with `current_step=3` and reload — wizard jumps to Step 3.
- Activate, then read `icp_fit_engines.status`. Equals `'regenerating'`. Overview shows the banner.
