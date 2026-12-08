# Resident Experience Intelligence and Performance PRD Suite

**Status:** Implementation-ready  
**Owner:** Autonomous Public Services  
**Date:** 9 August 2026  
**Primary audience:** Product, Design, Engineering, Delivery and Assurance

## 1. Executive summary

Resident Experience is the governed interaction layer that turns the Service Design into the minimum resident journey required to reach an outcome and safely invoke a Procedure. It must not present as a form or survey builder.

The next increment elevates the product in three connected ways:

1. **UX/UI elevation:** make the ordered journey visually legible, component-aware and connector-aware without clutter.
2. **Journey Intelligence:** keep the journey deterministic in its approved goals, semantic facts, policy constraints, connector capabilities and Procedure boundary, while allowing AI to interpret resident input, resolve approved facts and select bounded follow-up.
3. **Journey performance:** make a published Resident Experience observable at journey level when real runtime telemetry exists.

This increment introduces **Journey Intelligence only**. Step Intelligence, including per-step analytics and detailed per-step reasoning inspection, is deferred.

## 2. Non-negotiable product rule: no showcase state

From this increment onwards, **nothing shown in the product may be hardcoded merely to demonstrate functionality**.

Every visible value, status, recommendation, connector result, option set, metric, trend or sparkline must be derived from one or more of:

- persisted Service Design or Resident Experience configuration;
- the published Procedure invocation contract;
- linked governing sources or confirmed organisational decisions already represented in the design;
- selected connectors and their actual approved capabilities;
- an actual configured connector/test-environment response;
- resident/user input;
- persisted runtime events or aggregates calculated from those events.

Consequences:

- no service-specific templates embedded in production code;
- no hardcoded Housing Complaints journeys, options, connector results or analytics values;
- no mock percentages, fake sparklines, synthetic trend points or seeded production analytics;
- no fabricated external records in preview;
- no AI/connector badge unless the underlying journey metadata actually says that capability powers the interaction;
- no performance component unless a real telemetry query can populate it;
- when data is unavailable, show a truthful empty/unavailable state or omit the element entirely.

Static product primitives such as supported component **types**, labels, icons and validation rules may exist in code. Their service-specific configuration and displayed operational state must come from real persisted/runtime data.

## 3. Product position

```text
Service Design
  defines outcome, approved semantic facts, policy rules, connector use and Procedure needs
        ↓
Resident Journey
  defines ordered goals and the approved interaction envelope
        ↓
Journey Intelligence
  interprets input and resolves minimum sufficient information inside that envelope
        ↓
Reusable components + connectors
  present the appropriate interaction and retrieve/validate trusted data
        ↓
Review + submission boundary
  resident confirms consequential information
        ↓
Procedure invocation contract
  receives resolved semantic outputs and starts deterministic operational work
```

The product should feel like an **intelligent service orchestrator**, not a low-code form builder.

## 4. Suite contents

| PRD | Purpose |
|---|---|
| [01. Resident Experience UX/UI Elevation](./01-resident-experience-ux-ui-elevation.md) | Reframes authoring around goals, components, connectors and a clean ordered journey. |
| [02. Journey Intelligence and Agentic Interaction](./02-journey-intelligence-and-agentic-interaction.md) | Defines the deterministic envelope and bounded agentic behaviour used to understand residents and resolve information. |
| [03. Journey Performance and Sparklines](./03-journey-performance-and-sparklines.md) | Adds real journey-level telemetry, trends and operational performance monitoring. |

## 5. Product principles

### 5.1 Deterministic envelope, agentic understanding
Policy, Service Design, Procedure inputs, semantic keys, approved connector capabilities, assurance, review and submission constraints remain deterministic. AI may interpret, normalise, classify, retrieve, confirm and ask bounded follow-up inside those constraints.

### 5.2 Goal first, component second
A journey step is primarily a goal. The component is the best approved interaction pattern for achieving it, not the source of truth.

### 5.3 Components are reusable service primitives
A component may combine UI, semantic outputs, connector capability requirements, AI interpretation policy and deterministic fallback behaviour. Connector-specific availability is resolved from actual Service configuration, not from a hardcoded demo catalogue.

### 5.4 Connectors are visible only when they materially power the experience
Supplier identity appears when the persisted journey/acquisition plan references an approved connector/capability. Branding is explanatory, not decorative.

### 5.5 Minimum sufficient information
Retrieve, derive or confirm before asking where the governed design allows it. Number of questions/screens is never a quality target.

### 5.6 One journey, one runtime truth
Authoring, preview, published runtime and analytics resolve from the same version-pinned journey and invocation contract.

### 5.7 Observable by design
Live journeys emit structured events sufficient to calculate genuine completion, timing, connector, clarification, hand-off and Procedure-start measures without copying unnecessary resident content into analytics.

## 6. Scope boundary

### Included
- compact ordered journey authoring;
- response-format and component recommendations generated from actual Service inputs;
- reusable generic component types;
- connector-aware availability and supplier identity;
- one journey-level intelligence summary;
- bounded AI interpretation and adaptive clarification;
- semantic output resolution and minimum-information logic;
- preview from the actual draft/runtime contract;
- real journey-level telemetry and trends when available;
- version-aware performance filtering;
- readiness checks for unsupported component/connector use.

### Explicitly deferred
- standalone Step Intelligence;
- per-step performance dashboards;
- arbitrary autonomous tool use outside approved capabilities;
- AI invention of policy, legal duties, semantic inputs or Procedure requirements;
- a second free-form branching model;
- general-purpose survey-builder features;
- any placeholder/demo analytics in production UI.

## 7. Success measures

- A designer can tell which interactions are resident-facing, connector-powered, AI-interpreted and linked to the Procedure from real journey metadata.
- Generated journeys select suitable structured interactions when the Service Design supports them instead of defaulting to free text.
- Connector-backed information is retrieved or confirmed rather than repeatedly asked when approved capability exists.
- One natural-language response can safely resolve multiple approved semantic facts.
- Ambiguity produces bounded clarification or human support rather than silent guessing.
- Performance UI appears only when backed by genuine runtime telemetry and otherwise remains absent or explicitly empty.

## 8. Relationship to existing PRDs

This suite extends, rather than replaces, the existing Resident Experience Authoring and Service Invocation suite. The ordered journey, submission data contract, Service Submission boundary and immutable Procedure invocation contract remain authoritative.