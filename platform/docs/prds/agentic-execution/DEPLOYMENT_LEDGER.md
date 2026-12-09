# Agentic Execution — Deployment Ledger

Apply strictly in the order below. Every item is additive; nothing in this
programme drops an existing table, policy or function.

## Required existing secrets

| Secret | Used by |
| --- | --- |
| `SUPABASE_URL` | all agent Edge Functions |
| `SUPABASE_SERVICE_ROLE_KEY` | all agent Edge Functions; also the internal-invocation credential for `outcome-agent-runtime` |
| `SUPABASE_ANON_KEY` | JWT-scoped clients |
| `LOVABLE_API_KEY` | `compile-agent-contract`, `outcome-agent-runtime`, `simulate-outcome-agent`, `agent-explainer` |

No new secret is introduced by this programme.

## 1. Migrations, in order

| # | Migration | Provides | Depends on |
| --- | --- | --- | --- |
| 1 | `20260803120500_agent_capability_registry.sql` | `capability_definitions`, `capability_versions`, certification model | `organizations`, `workspace_role_assignments` |
| 2 | `20260803130000_agent_contract_versioning.sql` | `agent_contracts`, `agent_contract_versions`, shape/capability validators | 1 |
| 3 | `20260803133000_agent_run_event_model.sql` | `agent_runs`, `agent_run_events` | 2 |
| 4 | `20260803140000_agent_human_approvals.sql` | approval requests and decisions | 3 |
| 5 | `20260803143000_agent_simulation.sql` | `agent_simulation_runs`, `simulation_status`, publication guard | 2, 3 |
| 6 | `20260803150000_agent_controlled_writes.sql` | governed write execution and idempotency | 3, 4, 5 |
| 7 | `20260803153000_agent_operations_evidence.sql` | operations and evidence export views | 3, 6 |
| 8 | `20260803160000_procedure_capabilities.sql` | procedure capability bindings and invocations | 1, 2, 3 |
| 9 | `20260803161000_agent_contract_release_alignment.sql` | `agent_contract_release_events`; publish guard bound to the exact tested version | 2, 5, 8 |

Migration 9 must run after 8. It replaces two functions defined earlier
(`require_passing_agent_simulation`, `mark_agent_contract_simulation_stale`) with
`CREATE OR REPLACE`, so applying it out of order would be silently reverted by 5.

## 2. New Edge Functions

Deploy after their migrations. All are safe to deploy before any capability
binding exists: with an empty registry they return empty lists or a validation
error, and none can execute an external write without a certified, enabled,
explicitly bound capability.

| Order | Function | Depends on migrations | Safe before bindings |
| --- | --- | --- | --- |
| 1 | `capability-registry` | 1 | Yes |
| 2 | `agent-contracts` | 2, 5, 9 | Yes |
| 3 | `compile-agent-contract` | 1, 2 | Yes |
| 4 | `simulate-outcome-agent` | 2, 3, 5 | Yes |
| 5 | `runtime-capability-authorize` | 1, 2, 3 | Yes |
| 6 | `execute-agent-capability` | 1, 2, 3, 4, 6 | Yes — refuses uncertified or unbound capabilities |
| 7 | `agent-approval` | 4 | Yes |
| 8 | `invoke-procedure-capability` | 8 | Yes |
| 9 | `procedure-orchestrator` | 3, 8 | Yes |
| 10 | `outcome-agent-runtime` | 1–6, 8 | Yes — read-only until bindings exist |
| 11 | `agent-operations` | 7 | Yes |
| 12 | `export-agent-evidence` | 7 | Yes |
| 13 | `agent-explainer` | 3 | Yes |

## 3. Changed existing Edge Functions

| Function | Change | Deploy after |
| --- | --- | --- |
| `star-executor` | Dispatches `outcomeAgentNode`; sends the internal-invocation marker; binds `procedure_capability_invocation_id`, `parent_agent_run_id` and `procedure_input` into the runtime context | `outcome-agent-runtime` |
| `agent-contracts` | Publishes the exact current version, records release events, no content-version increment on lifecycle transitions | migration 9 |
| `outcome-agent-runtime` | Trusted-internal identity check, scoped `runtime_context` merge | migration 8 |

## 4. Deploy order summary

1. Migrations 1–9 in order.
2. New Edge Functions 1–13 in the order above.
3. `outcome-agent-runtime` (changed) before `star-executor` (changed), so the
   executor never calls a runtime that rejects its internal marker.

## 5. Post-deployment smoke tests

1. `capability-registry` `list` for a workspace returns `200` with an array
   (empty is expected before bindings).
2. `agent-contracts` `create` with a compiled contract returns `201` and
   `current_version = 1`, `status = 'draft'`.
3. `agent-contracts` `publish` before simulation returns `422`
   `simulation_required`.
4. `simulate-outcome-agent` `run` returns a run row; re-publish then returns
   `200` with `published_version === current_version` and one new row in
   `agent_contract_release_events`.
5. Edit the contract: `simulation_status` becomes `stale` and publish is
   refused again.
6. `outcome-agent-runtime` called with a user JWT and a mismatched `user_id`
   returns `403 identity_mismatch`; called without the internal marker on a
   service-role token, it falls back to the JWT subject.
7. Run an XFlow containing a published Outcome Agent: `agent_runs` and
   `agent_run_events` populate and the XFlow timeline shows the agent sub-trail.
8. Confirm no capability has `certification = 'autonomous'` unless an operator
   set it: `select count(*) from capability_definitions where certification =
   'autonomous';` should be `0` on a fresh deployment.
