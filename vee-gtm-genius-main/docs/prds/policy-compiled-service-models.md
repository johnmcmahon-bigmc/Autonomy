# Policy-compiled service models

## Product hierarchy

Autonomy keeps the existing hierarchy and adds two governed layers between Services and Procedures:

```text
Service
├── Policy packs
│   ├── Authoritative source documents
│   ├── Precedence, jurisdiction and validity
│   └── Published version
├── Decision models
│   ├── Intents
│   ├── Facts
│   ├── Decisions
│   ├── Evidence requirements
│   ├── Rules
│   ├── Outcomes and actions
│   └── Human-review conditions
└── Procedures
    ├── Operational workflow / DAG
    ├── Target decisions from a decision model
    ├── Evidence and question strategy
    └── Policy gates and system actions
```

The user-facing mental model remains:

> A service is delivered through procedures, governed by policies and grounded in knowledge.

Internally, policies are compiled into reusable decision models. Procedures bind to the decisions they need rather than hard-coding a questionnaire.

## Why this belongs at service level

A policy pack normally governs several procedures. Awaab's Law, for example, influences damp and mould, excess cold, excess heat, fire, falls and structural hazard procedures. The policy should therefore be attached to the Housing service once and compiled into reusable decisions such as:

- is the issue in scope;
- which hazards may be present;
- is it potentially significant or emergency;
- which resident circumstances alter risk;
- what evidence is still material;
- which statutory clock applies;
- what immediate action and communication are required.

Each procedure selects the relevant decisions and can add local operational facts without duplicating the policy logic.

## Runtime conversation model

```text
Resident utterance
  -> intent and fact extraction
  -> applicable policy-pack resolution
  -> decision-model evaluation
  -> enrichment from connected systems
  -> material evidence gaps
  -> highest-value next question or evidence request
  -> re-evaluation
  -> procedure invocation / human review / explanation
```

Conversation is dynamic, but decisions remain governed by an approved, versioned model.

## Train experience

### Service > Policies

Replace the current flat policy-rule list with tabs:

1. **Policy packs** — versioned bundles of authoritative documents.
2. **Documents** — actual indexed sources with publisher, validity, authority, indexing and citations.
3. **Decision models** — compiled intents, facts, rules and actions awaiting review or published.
4. **Rules** — the existing Policy Gate objects used to constrain procedure execution.

### Procedure Studio

Add a **Decision context** configuration:

- decision model;
- target decisions;
- minimum-sufficient or comprehensive evidence strategy;
- highest-decision-value, policy-order or user-led question strategy;
- confidence threshold;
- human-review conditions.

The existing Capture & Clarify node becomes an Adaptive Evidence Collection node. Its visible fields are a runtime projection of unresolved evidence requirements, not a manually maintained fixed list.

## Source authority

Sources must never be treated as an undifferentiated RAG corpus. Each document records:

- document type;
- authority level;
- binding, advisory or informative status;
- jurisdiction;
- effective dates and version;
- publisher and source URL;
- owner and review cycle;
- citation behaviour;
- ontology mappings;
- indexing status and chunk count.

A policy pack defines precedence and purpose for each document. Primary and secondary legislation outrank guidance; local policy may specialise but must not contradict higher-authority rules; research informs service design but does not create a binding rule.

## Initial Awaab's Law policy pack

The bootstrap function imports and indexes:

1. Awaab's Law Phase 2 guidance for social landlords;
2. Phase 2 guidance to support triaging of hazards;
3. Phase 1 Test and Learn research executive summary.

The documents are fetched from official GOV.UK sources, parsed, chunked, embedded and linked to the Housing service and the `Awaab's Law Phase 2 — England` policy pack. Re-running is idempotent unless `force_reindex` is supplied.

## Delivery sequence

1. Apply the schema migration.
2. Deploy `ingest-knowledge`, `embed-text` and `bootstrap-awaab-policy-pack`.
3. Invoke the bootstrap function with the organisation and Housing service-area IDs.
4. Replace `knowledgeRegistry.ts` usage in Train with queries over `knowledge_documents`.
5. Add policy-pack and decision-model review screens.
6. Add the Decision Context / Adaptive Evidence nodes.
7. Add a policy compiler that proposes decision models and generated assurance cases for expert approval.

## Assurance principle

The model may choose the next conversational question. It may not invent binding policy. Extracted rules and decision models are drafts until approved, and every published decision rule must retain source provenance and version history.