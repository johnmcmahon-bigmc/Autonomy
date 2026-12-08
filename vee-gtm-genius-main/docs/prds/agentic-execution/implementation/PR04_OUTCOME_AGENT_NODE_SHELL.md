# PR 04 — Outcome Agent Node Shell

## Scope

This PR adds the dedicated Outcome Agent canvas primitive, draft data model and six-step configuration shell. It does not execute an agent and does not compile or publish a contract.

## Canvas card

The card communicates:

- Outcome Agent as a distinct primitive from Think;
- configured outcome;
- contract state;
- available and autonomous capability counts;
- maximum action budget;
- policy/validation attention state.

The node has normal input and output handles and is intended to be added, connected, cloned, versioned and published like any other DAG node.

## Configuration flow

1. Outcome
2. Capabilities
3. Authority
4. Boundaries
5. Completion
6. Review

The experience deliberately asks service-design questions rather than exposing planning loops, JSON, raw API tools or model prompts.

The right rail follows the existing “Autonomy understands” pattern and summarises the interpreted outcome and boundaries.

## Canvas integration contract

`outcomeAgentCanvasExtension.ts` exports:

- `OUTCOME_AGENT_NODE_TYPE`;
- `outcomeAgentNodeTypes` for the React Flow node registry;
- `outcomeAgentLibraryEntry` for the Add Node catalogue;
- `isOutcomeAgentNode` for click/modal routing.

The host canvas integration is kept as a narrow explicit spread/import so the Outcome Agent implementation remains isolated from existing node behaviour.

## Deferred

- Conversational compilation and capability suggestions.
- Contract persistence/versioning.
- Runtime execution.
- XFlow.
- Simulation and publishing.

## Deployment

No migration or Edge Function is introduced.
