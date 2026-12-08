# Service Authoring v2 — PRD suite

## Product decision

Autonomy Service authoring is redesigned around one simple contract:

**Outcome + Training & Guidance + Connectors + Procedure are inputs. Service Designer + Resident Experience are the authored design. Publish to Preview is the compiled output.**

The generated Service Plan is no longer treated as a separate source of truth. AI proposes a design, but the designer can deterministically review and override the resident journey and every consequential mapping.

## Non-negotiable AI model

The Service Architect is a high-value design flow and MUST use **OpenAI GPT-5.6 Sol** (`openai/gpt-5.6-sol`) for both initial design generation and corrective review. The model is deliberately pinned rather than controlled by a mutable environment override.

The Service Architect may use only:

- the Service outcome and explicit local instructions;
- governing sources linked to the Service;
- connectors explicitly included in the Service;
- the linked Procedure contract, including its required inputs and outputs;
- approved Service Area configuration required to interpret those inputs.

It must not silently inherit unlinked policy packs, prior generated Service Plans or generic sector templates as policy truth.

## Canonical authoring flow

1. **Outcome** — define the named service outcome, audience and successful completion.
2. **Training & Guidance** — link legislation, policy, guidance, procedures and service standards. Policy-pack compilation remains an internal implementation concern.
3. **Connectors** — choose the systems and approved read/write capabilities available to this Service.
4. **Procedure** — create, link or inspect the operational Procedure; expose the data its invocation contract requires.
5. **Service Designer** — review Autonomy's proposed stages, information, decisions, timescales, access, communications and exceptions. Decisions to confirm are integrated here.
6. **Resident Experience** — deterministically author the exact ordered resident journey, acquisition method, conditionality, controls and submission data mapping.
7. **Publish to Preview** — run deterministic readiness checks, compile immutable versions, publish to the Preview environment and open the Preview Experience.

## PRDs

- [01 — Authoring lifecycle and information architecture](./01-authoring-lifecycle.md)
- [02 — Procedure-aware Service Architect and GPT-5.6 Sol](./02-service-architect.md)
- [03 — Deterministic Resident Experience authoring](./03-resident-experience.md)
- [04 — Service Designer simplification and readiness](./04-service-designer-and-publish.md)
- [05 — Case property formats](./05-case-property-formats.md)

## Delivery slices

### Slice A — Service Architect

- Pin GPT-5.6 Sol.
- Supply linked Procedure input contract to Service Architect.
- Remove arbitrary component-count quality scoring.
- Return actionable readiness findings.

### Slice B — Service Builder shell

- Replace the legacy seven-step IA with the canonical seven tabs above.
- Move Procedure before Service Designer.
- Remove hard-coded Assurance from the primary authoring flow.
- Rename Rules and guidance to Training & Guidance.

### Slice C — Service Designer and Resident Experience

- Make Resident Experience a first-class tab.
- Reuse the authoritative ordered journey and submission-data tooling already available in Procedure Resident Experience.
- Consolidate access/authentication.
- Standardise every expandable section through one component.
- Move generation provenance out of the primary scroll.

### Slice D — Publish to Preview

- Run deterministic readiness rather than hard-coded assurance scenarios.
- Require Procedure, input mapping, connectors, authentication, journey and invocation contract readiness.
- Publish and provide a direct Open Preview action.

### Slice E — Case property formats

- Add Email and Phone field types.
- Enforce built-in and optional custom pattern validation consistently.

## Success criteria

A service designer can answer, without inspecting technical JSON:

1. What outcome am I creating?
2. What rules train it?
3. Which connectors can it use?
4. Which Procedure runs after submission and what inputs does it need?
5. What has Autonomy derived and what needs my decision?
6. Exactly what will the resident experience, in what order, and what can I change?
7. Exactly what data is submitted to the Procedure?
8. What blocks publishing?
9. Once published, where can I preview it?

There must be one authoritative answer to each question.