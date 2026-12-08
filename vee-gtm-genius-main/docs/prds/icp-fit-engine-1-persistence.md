# PRD 1 — ICP Fit Engine: Persistence foundation

**Status**: Draft (specced, not yet scheduled)
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 1 of 9 — depends on nothing; unblocks PRDs 2–8.

---

## Context

Every screen at `/icp-fit-engine/*` reads from a hand-written mock at [`src/data/icpFitEngineMock.ts`](../../src/data/icpFitEngineMock.ts). Nothing persists. Nothing differs per workspace. This PRD lays down the database schema, RLS policies, RPCs, and a React hook so subsequent PRDs can swap mock for real with one-line changes per page.

The schema mirrors the canonical type model already in [`src/types/icpFitEngine.ts`](../../src/types/icpFitEngine.ts), so engineering work is mostly mechanical: SQL columns reflect TS fields, RPCs return the same shape, the hook returns the same object.

Crucially, the existing `icp_data` table (used by the classic `/icp` page) **stays untouched** — the Fit Engine becomes its own first-class object alongside it. A one-way migration seeds the existing row into the new shape so workspaces with classic ICPs don't see an empty Fit Engine.

---

## Goals

- Stand up the full ICP Fit Engine schema in Supabase with RLS, foreign keys, and indexes that match the access patterns of the 9 screens.
- Ship a single `useICPFitEngine(productId)` hook that returns the same shape as today's mock import so screen components change one line each.
- Seed the classic `icp_data` row for any workspace that already has one, so existing users don't lose state.

## Non-goals

- No wizard write path (PRD 2).
- No generation agent (PRD 3).
- No CRM scoring (PRD 5).
- No edge functions. Pure RPCs + table writes for now.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| One table per object vs JSONB columns | One table per object | Matches access patterns (scoring screen reads `icp_scoring_dimensions`; explorer reads `icp_evidence`). JSONB would force every screen to fetch the whole tree. |
| Versioning | `icp_fit_engines.version` + immutable `icp_fit_engine_versions` snapshot rows | Lets PRD 8 (delta apply) reference "ICP at version 3" without losing history. |
| Multi-ICP / variants from day one | `icp_fit_engines.parent_icp_id NULL` for primary, set for variants | Avoids a schema migration in PRD 8. |
| RLS pattern | `WHERE product_id IN (SELECT id FROM products WHERE workspace_id = current_workspace_id())` | Matches the existing `icp_data` policy. |
| Hook shape | Identical to `MOCK_ICP_FIT_ENGINE` | Zero-effort swap for screen components. |

---

## Schema

| Table | Key columns |
|---|---|
| `icp_fit_engines` | `id`, `workspace_id`, `product_id`, `parent_icp_id` (nullable, FK self), `name`, `description`, `status`, `version`, `confidence_score`, `market_fit_score`, `completeness_score`, `health_score`, `addressable_accounts`, `win_rate_uplift`, `revenue_influenced`, `agents_powered`, `signals_tracked`, `data_freshness`, `sources_active`, `model_version`, `last_refreshed_at`, `created_by`, timestamps |
| `icp_fit_engine_versions` | `id`, `icp_id`, `version`, `snapshot jsonb`, `created_at`, `created_by` |
| `icp_sections` | `id`, `icp_id`, `type`, `title`, `summary`, `confidence_score`, `completeness_score`, `impact_on_fit_score`, `last_updated_at` |
| `icp_fields` | `id`, `section_id`, `name`, `field_type`, `value jsonb`, `priority`, `confidence_score`, `evidence_count`, `evidence_strength`, `evidence_type`, `reasoning`, `source_references text[]`, `locked`, `user_override`, `last_validated_at` |
| `icp_evidence` | `id`, `field_id`, `source_id`, `source_type`, `source_name`, `classification`, `strength`, `summary`, `confidence_contribution`, `conflicting`, `freshness_score`, `created_at` |
| `icp_evidence_sources` | `id`, `icp_id`, `source_type`, `source_name`, `record_count`, `last_synced_at` |
| `icp_scoring_models` | `id`, `icp_id`, `version`, `overall_score`, `top_positive_signals text[]`, `top_negative_signals text[]`, `last_recalculated_at` |
| `icp_scoring_dimensions` | `id`, `scoring_model_id`, `name`, `weight`, `current_score`, `max_score`, `confidence`, `evidence_summary`, `positive_signals text[]`, `negative_signals text[]` |
| `icp_matched_accounts` | `id`, `icp_id`, `account_id` (FK `accounts`), `fit_score`, `fit_band`, `top_signals text[]`, `recommended_agent_id`, `status`, `priority`, `last_scored_at` |
| `icp_delta_changesets` | `id`, `icp_id`, `summary`, `recommended_action`, `confidence_before`, `confidence_after`, `fit_score_before`, `fit_score_after`, `high_fit_accounts_before`, `high_fit_accounts_after`, `detected_at`, `applied_at`, `applied_by` |
| `icp_delta_changes` | `id`, `changeset_id`, `field_path`, `change_type`, `current_value`, `proposed_value`, `reason`, `confidence_delta`, `evidence text[]`, `requires_approval`, `decision`, `decided_at`, `decided_by` |
| `icp_next_actions` | `id`, `icp_id`, `title`, `description`, `impact`, `confidence_gain`, `recommended_now`, `cta`, `completed_at` |
| `icp_powered_agents` | `id`, `icp_id`, `agent_id` (FK `stars`), `fields_used text[]`, `status`, `expected_value`, `last_run_at` |

All tables: `workspace_id` derived implicitly via product join; explicit `created_at`/`updated_at`; indexes on every FK.

---

## RPCs

- `bootstrap_icp_fit_engine(p_product_id uuid) returns icp_fit_engines` — creates an empty engine if none exists, otherwise returns the current one. Idempotent.
- `get_icp_fit_engine(p_product_id uuid) returns jsonb` — returns the full tree (engine + sections + fields + scoring + evidence sources + matched accounts + agents + next actions + pending delta) in one round trip, shaped to match `MOCK_ICP_FIT_ENGINE`.
- `save_icp_field(p_field_id, p_value jsonb, p_locked, p_user_override)` — single-field update with version bump.
- (PRD 8 will add `apply_icp_delta` and `propose_icp_delta`.)

---

## React layer

- New `src/hooks/useICPFitEngine.tsx` — TanStack Query wrapper around `get_icp_fit_engine` with the same return shape as the current mock.
- Each Fit Engine page swaps `import { MOCK_ICP_FIT_ENGINE } from '@/data/icpFitEngineMock'` for `const { data: icp } = useICPFitEngine(productId)`.
- Delete `src/data/icpFitEngineMock.ts` at the end of PRD 1 to prevent accidental re-use.

---

## Seed migration

For every existing `icp_data` row:
1. Insert one `icp_fit_engines` row with derived `confidence_score` = `progress / 100`.
2. Insert 8 `icp_sections` rows, one per existing dimension.
3. Insert `icp_fields` rows from `firmographics.company_sizes`, etc. Each gets `evidence_type='user_provided'`, `confidence_score=0.5` as a sane default.
4. Don't seed `icp_matched_accounts`, `icp_evidence`, or `icp_scoring_models` — those need agents (PRDs 3 + 5).
5. Leave `icp_data` untouched. Classic page keeps working.

---

## Acceptance criteria

- [ ] All 13 tables exist with RLS policies enforced and indexes in place.
- [ ] `bootstrap_icp_fit_engine` is idempotent and returns the same row on repeat calls.
- [ ] `get_icp_fit_engine` returns a payload that satisfies the existing `ICPFitEngine` TS type.
- [ ] Every Fit Engine page renders identical content after swapping mock → hook for a workspace that ran the seed.
- [ ] A workspace with **no** classic `icp_data` row sees the empty state on every Fit Engine page (no crashes).
- [ ] `src/data/icpFitEngineMock.ts` is deleted; CI passes.
- [ ] `/icp` (classic) is unchanged.

---

## Verification

- Supabase studio insert into `icp_fields` → re-render the Fit Engine → field shows updated value within the TanStack `staleTime`.
- Switch workspaces (impersonation) → all Fit Engine numbers change to that workspace's row.
- Delete the workspace's `icp_fit_engines` row → bootstrap recreates it on next page load.
