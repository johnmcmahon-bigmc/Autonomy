# PR 02 — Capability Registry Persistence and Administration

## Scope

This PR establishes the design-time registry used to describe, version and certify the business capabilities that may later be granted to an Outcome Agent. It does not execute capabilities and does not expose the Outcome Agent node.

## Persistence

Migration: `20260803120500_agent_capability_registry.sql`

Tables:

- `capability_definitions`: current workspace-scoped definition and certification state.
- `capability_definition_versions`: immutable snapshots of every create, update, certification and disable action.

Workspace membership is represented by `workspace_role_assignments`. Authenticated members may read definitions and history. Writes are service-role only and must pass through the Edge Function, which performs permission checks and writes the immutable version record.

New permissions:

- `agent:capability:view`: owner, admin, member and guest.
- `agent:capability:manage`: owner and admin.

## Edge Function

Function: `capability-registry`

All calls use `POST` with an `action` field.

| Action | Permission | Purpose |
| --- | --- | --- |
| `list` | `agent:capability:view` | List workspace definitions with optional certification/enabled filters. |
| `get` | `agent:capability:view` | Read one definition. |
| `versions` | `agent:capability:view` | Read immutable version history. |
| `create` | `agent:capability:manage` | Create a declared definition and version 1. |
| `update` | `agent:capability:manage` | Update a definition and increment its version. |
| `certify` | `agent:capability:manage` | Change certification after safety validation. |
| `disable` | `agent:capability:manage` | Disable and suspend a definition. |

The function requires a valid invocation JWT, rejects caller-supplied privilege claims, checks the JWT subject against any supplied user ID, applies `has_permission`, and writes an audit event for each mutation.

Stable errors use `{ error: { code, message, details } }`.

## Safety rules

Database and Edge Function checks prevent:

- mandatory dry run where dry run is unsupported;
- ready certification without typed input/output schema and audit behaviour;
- high or critical risk capabilities becoming autonomous-ready;
- financial capabilities becoming autonomous-ready;
- autonomous write certification without idempotency;
- autonomous-ready certification without a usable authority level.

Connector metadata conversion produces only `declared` draft capabilities. It never certifies a connector action.

## Frontend API

- `capabilityRegistryService` wraps the Edge Function and maps database rows to canonical agentic types.
- `useCapabilityRegistryList`, `useCapabilityRegistryDetail`, `useCapabilityRegistryVersions` and `useCapabilityRegistryMutations` provide typed React Query access and invalidation.

No route or visible administration page is added in this PR.

## Deployment dependency

Apply the migration before deploying `capability-registry`. The frontend hooks must not be used until both are live.

## Deferred

- Registry administration UI.
- Node-to-capability adapters.
- Runtime execution.
- Contract capability grants.
- Outcome Agent configuration.
- Automatic certification.
