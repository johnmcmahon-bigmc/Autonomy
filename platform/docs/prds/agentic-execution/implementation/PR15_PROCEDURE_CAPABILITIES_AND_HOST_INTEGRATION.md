# PR 15 — Procedure Capabilities and Outcome Agent Host Integration

## Scope

Completes the Outcome Agent programme by wiring it into the live XFlow host and
closing the production-readiness gaps found in review. No capability layer,
migration, Edge Function or programme component was removed.

## 1. Host integration

- `src/components/stars/canvas/nodeLibrary.ts` — `agents` category and the
  Outcome Agent entry derived from `outcomeAgentLibraryEntry` (single source of
  truth).
- `AddNodeModal.tsx`, `QuickAddMenu.tsx`, `ToolbarFlyout.tsx` — agents category
  iconography.
- `StarCanvasBuilder.tsx` — registers `outcomeAgentNode`, opens
  `OutcomeAgentNodeModal` with organisation, service area, procedure release and
  the canvas graph (`nodes`, `edges`).
- `XFlowTimeline.tsx` — mounts `AgentXFlowTimeline` for agent nodes.
- `supabase/functions/star-executor/index.ts` — dispatches `outcomeAgentNode` to
  `outcome-agent-runtime` and maps terminal and `awaiting_approval` states back
  onto the DAG.

## 2. Internal runtime authentication

`outcome-agent-runtime` no longer trusts a service-role JWT subject as an acting
identity. `body.user_id` is honoured only when both hold:

- the Bearer token is exactly `SUPABASE_SERVICE_ROLE_KEY`; and
- the explicit internal marker `star-executor` is present, as the
  `x-internal-invocation` header or `internal_invocation` body field.

Otherwise the authenticated JWT subject is authoritative and a supplied
`user_id` that differs is rejected with `identity_mismatch`. The acting user's
`agent:xflow:create` permission and organisation scope are still checked.
`star-executor` sends both the header and the body marker.

## 3. Runtime context and procedure invocation metadata

- `runtime_context` is merged over `star_executions.outputs` for approved
  ancestor observations, after stripping scope-bearing keys (organisation,
  contract, capability, authority, grants, controls, permissions, user).
- `star-executor` accepts `procedure_capability_invocation_id`,
  `parent_agent_run_id` and `procedure_input`, binding them to
  `runtimeContext.procedure_capability` and the read-only `procedure_input`
  namespace. Caller metadata never confers workspace authority; the organisation
  still comes from the STAR definition.
- Trigger, retry and resume behaviour is unchanged.

## 4. Exact simulation-to-publication alignment

Migration `20260803161000_agent_contract_release_alignment.sql`:

- adds the immutable `agent_contract_release_events` audit table (RLS: workspace
  members read, service role writes; mutation trigger blocks update/delete);
- strengthens `require_passing_agent_simulation` so publication requires
  `published_version = current_version`, an unchanged content version, an
  unmutated contract snapshot, and a simulation run that `passed` for that exact
  version, contract and organisation;
- strengthens `mark_agent_contract_simulation_stale` so any contract content
  change marks the simulation stale.

`agent-contracts` publishes the exact current version, no longer increments the
content version on publish/suspend/retire, and records a release event plus an
audit event instead of a new content version.

## 5. Capability scoping in the modal

`src/lib/agentic/capabilityScope.ts` filters the registry to capabilities
approved for this procedure by `sourceReference.nodeId` on this canvas, a
procedure provider or source matching this exact procedure release, or an
explicit scope template for it. Unavailable, stale, disabled or uncertified
capabilities are shown as issues and excluded from the compiler's usable set.
Nothing is auto-certified or auto-enabled.

## 6. Publication UX integrity

Opening a configured Outcome Agent rehydrates the persisted contract, its
version, validation summary, published version and simulation status. Node data
persists `contractId`, `contractVersion`, `publishedVersion`,
`contractStatus` and `simulationStatus`. `published` is displayed only after the
server returns `status = 'published'` for the current version; recompiling or
editing marks the simulation stale and requires save, validation and simulation
again.

## Deferred

No autonomous external-write binding is seeded or enabled. Write capabilities
remain `propose`/approval-gated until an operator certifies them.
