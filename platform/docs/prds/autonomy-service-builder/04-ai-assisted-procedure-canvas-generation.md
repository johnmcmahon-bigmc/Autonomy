# PRD 04: AI-Assisted Procedure Canvas Generation

**Status:** Proposed  
**Product area:** Procedures and Canvas  
**Primary user:** Service designer  
**Primary outcome:** Autonomy generates a credible first working procedure directly into the existing editable Procedure Canvas.

## 1. Product proposition

> Autonomy should remove unnecessary blank-canvas construction while making the Canvas more valuable, not less important.

The user supplies governed context and local operating choices. Autonomy proposes a valid procedure graph. The user reviews, edits and approves that graph on the same Canvas used for execution.

## 2. Inputs

Generation consumes exact versions of:

- procedure setup draft;
- service-requirement model;
- policy pack and decision model;
- approved controls;
- semantic fact catalogue;
- selected case type;
- connected and permitted connector capabilities;
- runtime access and assurance policies;
- communication capabilities;
- supported Canvas node registry;
- existing Canvas and locked content, where present.

## 3. Outputs

A generation run produces:

- proposed Canvas nodes and edges;
- node configuration;
- origin and provenance metadata;
- unresolved local choices;
- capability gaps;
- access and assurance implications;
- human-review routes;
- proposed test scenarios;
- generation rationale and model provenance;
- deterministic validation result.

The output is saved as a new draft Canvas version. It never silently replaces a live version.

## 4. Generation architecture

```text
Service requirements and local choices
        ↓
Deterministic dependency planner
        ↓
AI procedure planner constrained to supported primitives
        ↓
Deterministic graph constructor
        ↓
Graph validation and capability validation
        ↓
Suggested Canvas draft
```

### 4.1 Deterministic dependency planner

Builds a dependency graph from:

- facts needed for each decision;
- capability inputs and outputs;
- case creation requirements;
- communication triggers;
- review prerequisites;
- access and assurance prerequisites.

It establishes what must happen before what, without choosing visual layout or prose.

### 4.2 AI procedure planner

Proposes:

- coherent stages;
- placement of policy checks;
- branching structure;
- likely fallbacks;
- human-readable node labels;
- local operational questions.

It may only reference:

- supported node types;
- approved decisions;
- supplied capability IDs;
- supplied semantic facts;
- supplied case actions;
- supplied communication channels.

### 4.3 Deterministic graph constructor

Creates valid node and edge records with:

- stable IDs;
- valid handles;
- valid configuration shapes;
- canonical mappings;
- no disconnected required route;
- no unsupported capability;
- no invented vendor operation.

## 5. Generated node types

The first production scope includes:

- Trigger or procedure entry;
- Deterministic Check;
- Policy check;
- Data Source;
- Think or approved derivation;
- Human review;
- System Update;
- Autonomy Case action;
- Delivery or resident communication;
- Start another procedure;
- Evidence pack or audit action;
- completion or handback.

Front-door orchestration primitives such as Intent Router and Capture / Clarify are not generated as ordinary procedure nodes when the Resident Experience runtime already performs them.

## 6. Policy check generation

For each applicable decision, the generator must:

1. identify all mapped approved controls;
2. identify required facts;
3. place the check at the earliest point where those facts are available;
4. configure the exact decision ID and version;
5. create labelled outcome branches;
6. route `needs_review` conservatively;
7. attach provenance and rationale.

A decision may be evaluated once or at multiple explicit checkpoints where context materially changes. Duplicate checks require an explanation.

## 7. Connector node generation

For each required capability:

- choose only a connected and administratively permitted capability version;
- map canonical inputs from earlier facts;
- expose canonical outputs;
- attach fallback behaviour;
- indicate runtime scope and assurance requirements;
- mark unsupported or denied capabilities as blocking gaps.

The generator may not create a direct resident-to-vendor API call.

## 8. Case and communication generation

### 8.1 Case actions

Use the selected published case type to propose:

- create, link or update behaviour;
- property mappings;
- evidence links;
- status transitions;
- deadlines;
- owner or team assignment.

A mandatory case field without an acquisition path becomes a readiness issue, not an automatic resident question.

### 8.2 Communications

Use approved communication requirements and available channels to propose:

- confirmation;
- evidence requests;
- updates;
- review or delay messages;
- completion or next-step messages.

Content remains grounded in approved policy and actual procedure behaviour.

## 9. Canvas experience

### 9.1 Generation entry

Primary action:

- **Generate suggested procedure**.

For an existing Canvas:

- **Suggest improvements**.

### 9.2 Progress

Show durable steps:

```text
✓ Resolved policy decisions
✓ Planned required facts
✓ Matched connector capabilities
→ Designing procedure stages
○ Constructing Canvas
○ Validating routes
```

### 9.3 Result summary

Before opening the Canvas, show:

- nodes added;
- policy checks;
- connector actions;
- human-review routes;
- unresolved choices;
- blockers and warnings.

### 9.4 Canvas presentation

Generated nodes display a subtle **Suggested by Autonomy** origin state. The normal node UI remains available for editing.

## 10. Safety and governance

- Generation cannot publish.
- Unsupported or denied capabilities cannot be inserted as executable nodes.
- High-risk decisions with mandatory review must include a real human-review route.
- Every system write requires a versioned capability and explicit mapping.
- Every policy check must pin the decision model or release context.
- Every generated statement retains provenance.
- Model and prompt versions are stored.

## 11. Failure handling

### Model failure

Persist the deterministic dependency plan and show **Procedure design incomplete**. Do not create a generic guessed graph.

### Validation failure

Open the draft Canvas with invalid nodes clearly marked and publication blocked, or abort generation when the structure cannot be represented safely.

### Missing capability

Insert a non-executable setup gap card in the generation summary, not a fake connector node.

## 12. Testing

Automated generation tests cover:

- linear service;
- multi-outcome policy route;
- mandatory human review;
- connector read then write;
- connector unavailable;
- case creation;
- cross-procedure hand-off;
- resource-specific authentication prerequisite;
- locked existing nodes;
- cyclic dependency rejection.

The Damp and Mould reference benchmark should generate a flow including immediate risk, property context, unresolved hazard facts, policy route, case creation, repair or inspection action, and resident confirmation where supported.

## 13. Acceptance criteria

1. A Ready setup can generate a new persisted Canvas draft.
2. The generated graph uses only registered node types and permitted capabilities.
3. Policy checks are placed after their required facts become available.
4. Connector mappings use canonical semantic facts.
5. Generated nodes remain fully editable.
6. No existing live Canvas is overwritten.
7. Model failure cannot produce an ungoverned fallback graph.
8. Missing capabilities are explicit blockers.
9. Generated provenance and origin metadata are visible.
10. The reference Housing service produces a credible first flow that requires refinement rather than reconstruction.
