# PR 03 — Read-only Capability Adapters

## Scope

This PR establishes the first runtime-safe capability adapters that an Outcome Agent may eventually invoke. The release remains incapable of writing to systems.

## Design-time discovery

`discoverReadCapabilities` derives draft capability definitions from:

- configured `dataSourceNode` nodes;
- configured `policyGateNode` nodes;
- ancestor nodes explicitly marked `exposeToOutcomeAgent`.

Discovery never certifies a capability. Every discovered definition remains `declared` until it is reviewed through the capability registry.

System Update, Delivery, Payment and Asset nodes are deliberately excluded.

## Runtime adapters

`supabase/functions/_shared/agent_capabilities.ts` provides:

- a common invocation, scope and observation contract;
- configured Data Source adapters;
- policy-control retrieval adapters;
- approved ancestor-snapshot adapters;
- an in-memory registry that blocks unknown capabilities.

The adapters receive constrained callbacks from a future orchestrator. They do not query arbitrary tables or reconstruct connector credentials.

## Security and scope

- The runtime owns organisation, procedure, execution, case, person, property and authentication bindings.
- The model cannot change immutable scope fields.
- Ancestor outputs are unavailable unless the node is explicitly exposed.
- A configured node is represented as a typed capability; the agent does not re-run arbitrary React Flow nodes.
- All observations include a concise source/evidence reference for XFlow.

## Deployment

No migration or Edge Function is added by this PR. The shared Edge Function module is deployed automatically with whichever Edge Function first imports it.

## Deferred

- Model planning and capability selection.
- Capability certification administration UI.
- Agent run persistence.
- XFlow rendering.
- Any System Update, communication, financial or asset capability.
