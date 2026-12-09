# PRD 5 — ICP Fit Engine: Real scoring & matched accounts

**Status**: Draft
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 5 of 9 — depends on PRDs 1 and 3.

---

## Context

After PRD 3 the workspace has a real ICP. Now we need to score actual accounts against it. The Scoring Model page shows seeded weights; Matched Accounts shows seeded rows. None of it is wired. This PRD adds:

1. A **Scoring Agent** that reads the ICP and the workspace's CRM accounts and writes scored rows.
2. **Recalculate** as a real button that enqueues a fresh run.
3. **Push to HubSpot / Salesforce** that writes `vee_icp_fit_score` and `vee_icp_top_signals` as custom properties on the CRM account record via the existing integration write API.
4. **Find lookalikes** that calls the enrichment pipeline (Clearbit / ZoomInfo) and inserts candidates.
5. **Edit model** weights editor that writes through to `icp_scoring_models`.

## Goals

- A workspace with a populated ICP and HubSpot connected sees real fit scores for every CRM account within 5 minutes of Recalculate.
- Push to HubSpot writes two custom properties on the account and they appear in HubSpot within 30 seconds.
- Lookalikes returns ≥10 new candidate accounts on first run for a typical mid-market workspace.

## Non-goals

- Account-level UX (drill into NovaTech to see its full fit breakdown). Phase 2 follow-on.
- Predictive scoring (likelihood-to-close). Out of scope; this PRD covers static fit only.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Where the agent runs | New Vee Star, same pattern as PRD 3 | Re-uses runtime, retry, telemetry. |
| Scoring formula | Weighted sum across the 7 dimensions from §6.3 of the original PRD | Already canonical in `icp_scoring_dimensions`. |
| Push-to-CRM mechanism | Existing `useIntegrations` adapter's `writeCustomProperty` method (new in this PRD) | One adapter per CRM; same surface for HubSpot / Salesforce / Pipedrive. |
| Custom property names | `vee_icp_fit_score` (number, 0–100) and `vee_icp_top_signals` (string, comma-separated) | Stable, namespaced, never clashes with customer-owned properties. |
| Lookalikes provider | Reuses workspace's configured enrichment integration | No new vendor decision. |

---

## RPCs

- `enqueue_icp_scoring_run(p_icp_id)` — kicks off the scoring agent.
- `enqueue_lookalike_run(p_icp_id, p_seed_account_ids uuid[])` — kicks off lookalike enrichment.
- `update_icp_scoring_dimension(p_dim_id, p_weight, p_signals)` — weights editor save.

## Adapter additions

- `useIntegrations(productId).writeCustomProperty({ recordType: 'account', recordId, properties })` — implemented for HubSpot and Salesforce in this PRD.

## React layer

- `useMatchedAccounts(icpId, filters)` — paginated list.
- New `WeightsEditor` component opened by "Edit model".
- Per-row "Push to CRM" action and bulk "Push to HubSpot" button gated on `isCRMConnected`.

---

## Acceptance criteria

- [ ] Recalculate writes `icp_matched_accounts` rows for every CRM account in the workspace.
- [ ] Push from a single row writes the two custom properties on the CRM record.
- [ ] Bulk push writes for every visible account within the configured rate limit.
- [ ] Lookalikes inserts ≥10 rows with `status='draft'` on first run.
- [ ] Weights editor save updates the dimension row and triggers a Recalculate.

## Verification

- Run a real Recalculate against a test workspace with 500 HubSpot accounts; spot-check 10 random fit scores against the dimension breakdown.
- Push one account; open HubSpot UI; confirm the two custom properties exist with the right values.
- Edit a weight from 20% to 30% and Recalculate; confirm the affected accounts' scores shift in the expected direction.
