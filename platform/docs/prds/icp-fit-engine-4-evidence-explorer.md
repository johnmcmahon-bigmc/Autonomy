# PRD 4 — ICP Fit Engine: Evidence Explorer interactivity

**Status**: Draft
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Phase**: 4 of 9 — depends on PRDs 1 and 3.

---

## Context

After PRD 3 the database is full of real evidence. The Evidence Explorer at `/icp-fit-engine/evidence` already renders evidence beautifully but is hard-wired to a single field (`f-company-size`). Source sidebar items don't filter. "Update field" does nothing. This PRD wires the page up to its real model.

---

## Goals

- The user can navigate to any field's evidence directly from anywhere in the app: from a section card on Criteria, from the ICP overview, or via deep link.
- The source sidebar filters: clicking "CRM Closed-Won" shows only evidence from that source. Multi-select via shift-click.
- "Update field" opens an editor that writes through to `icp_fields`, marks `user_override=true` and `locked=true`, and triggers a confidence recompute.
- Locked fields render with a lock icon and are skipped by the refresh agent (PRD 8).

## Non-goals

- Bulk edit across fields.
- Editing evidence items themselves — evidence is a derived artefact owned by the agents, not the user.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Deep-link strategy | `?field={id}&sources={ids}` query params | Shareable URLs; the React Router pattern already used in `/integrations`. |
| Edit drawer | Re-use existing `EvidenceDrawer` from `src/components/gtm-hq/intelligence` | Already imported by classic `/icp`; same UX language. |
| Lock semantics | `locked=true` ↔ refresh agent skips; UI shows lock icon next to value | Mirrors §14 (Versioning & Governance) of the original PRD. |
| Confidence recompute on edit | Server-side after write, not client | One source of truth; same RPC will be used by the agent. |

---

## RPCs

- `save_icp_field(p_field_id, p_value jsonb, p_locked boolean, p_user_override boolean)` (added in PRD 1) — extended here to bump section + ICP confidence aggregates.
- `recompute_icp_confidence(p_icp_id)` — server-side recompute called after any field write.

## React layer

- `useICPField(fieldId)` — fetch one field plus its evidence.
- `useICPEvidenceForField(fieldId, filters)` — paginated evidence list with source filter.
- `ICPFitEngineEvidence.tsx`: read `field` and `sources` from search params, fall back to the first high-impact field if absent.
- Section cards on `/icp-fit-engine/criteria` get `<Link>` wrappers so each field jumps to its evidence.

---

## Acceptance criteria

- [ ] Deep linking to `/icp-fit-engine/evidence?field={uuid}` opens that field's evidence.
- [ ] Clicking a source row filters the list within 200ms.
- [ ] Shift-clicking a second source applies multi-filter.
- [ ] "Update field" writes through and the section/ICP confidence shifts within 1s.
- [ ] Locked field shows a lock icon and a tooltip "Won't be overwritten by refresh".
- [ ] Section cards on Criteria navigate to the right field.

---

## Verification

- Edit a field via the drawer; verify the new value in Supabase studio.
- Lock a field, run the PRD 8 refresh agent on a workspace; confirm the locked field's value didn't change.
- Deep-link from a marketing email to `/icp-fit-engine/evidence?field={id}` — the right field opens for a signed-in user.
