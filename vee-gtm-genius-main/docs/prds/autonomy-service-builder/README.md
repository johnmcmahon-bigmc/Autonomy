# Autonomy Service Builder PRD Suite

**Status:** Proposed implementation programme  
**Owner:** Autonomous Public Services  
**Date:** 29 July 2026  
**Product principle:** The Procedure Canvas remains the authoritative, editable definition of how a service operates. Autonomy generates into the Canvas; it does not replace it.

## Executive summary

Autonomy already has credible foundations across governed knowledge, policy-pack analysis, approved controls, compiled decision models, persisted procedures, the Procedure Canvas, connector capabilities, case types, the Resident Experience runtime, XFlow and case management.

The next product increment should make those foundations feel like one exceptional service-building product.

A service designer should be able to:

1. add and govern policy, guidance and service-standard sources;
2. approve the controls, decisions, facts and capability requirements inferred by Autonomy;
3. create a service procedure by supplying only the local choices the source material cannot determine;
4. generate a suggested end-to-end procedure directly onto the existing Canvas;
5. edit, lock, test and approve that Canvas;
6. compile the Resident Experience from the approved Canvas, applicable policy, case type, available data and runtime access rules;
7. publish one immutable service release;
8. review controlled change proposals when policy, systems or local configuration change.

The suite deliberately separates four concepts:

- **Policy truth:** what the service must, must not or may do.
- **Operational orchestration:** what the approved Procedure Canvas does.
- **Runtime authority:** what data and actions are permitted for the current actor, assurance state and resource relationship.
- **Experience projection:** what the resident or staff member sees and is asked to do.

## Target product flow

```text
Governed sources
        ↓
Policy pack analysis and human-approved controls
        ↓
Service intent, case type, systems and local choices
        ↓
Generate suggested procedure
        ↓
Editable Procedure Canvas
        ↓
Compile Resident Experience and staff/case behaviour
        ↓
Simulate, assure and publish one service release
        ↓
Operate, observe and review controlled change impact
```

## PRD catalogue

| PRD | Title | Primary outcome |
|---:|---|---|
| 00 | [Current Authoring Experience Simplification](./00-current-authoring-experience-simplification.md) | Removes misleading, non-functional and unnecessarily technical configuration. |
| 01 | [Canonical Service Authoring Model](./01-canonical-service-authoring-model.md) | Defines the source of truth and contract boundaries across policy, Canvas, data, cases and experiences. |
| 02 | [Guided Service Setup and Readiness](./02-guided-service-setup-and-readiness.md) | Replaces blank-procedure authoring with a short commissioning journey and explicit readiness. |
| 03 | [Policy Intelligence and Service Requirements](./03-policy-intelligence-and-service-requirements.md) | Turns approved policy interpretation into reusable, human-readable service requirements. |
| 04 | [AI-Assisted Procedure Canvas Generation](./04-ai-assisted-procedure-canvas-generation.md) | Generates a credible first working procedure into the existing editable Canvas. |
| 05 | [Canvas Governance, Regeneration and Change Impact](./05-canvas-governance-regeneration-and-change-impact.md) | Preserves human edits and presents controlled diffs when upstream configuration changes. |
| 06 | [Connector Capability and Runtime Data Access Control Plane](./06-connector-capability-runtime-access-control-plane.md) | Governs which runtimes may use each capability and which fields may be exposed. |
| 07 | [Progressive Assurance and Resource Binding](./07-progressive-assurance-and-resource-binding.md) | Applies identity, relationship and resource-specific proof proportionately at runtime. |
| 08 | [Policy-Compiled Resident Experience v2](./08-policy-compiled-resident-experience-v2.md) | Compiles a minimum-sufficient, connector-aware and assurance-aware journey from the approved Canvas. |
| 09 | [Cross-Service Runtime and Procedure Orchestration](./09-cross-service-runtime-and-procedure-orchestration.md) | Enables safe transitions between services without incorrectly carrying resource entitlements. |
| 10 | [Service Simulation, Publication and Operational Assurance](./10-service-simulation-publication-and-operational-assurance.md) | Tests and publishes the complete governed service as one immutable release. |

## Non-negotiable product decisions

1. The Procedure Canvas remains first-class and editable.
2. Generated flows are suggestions until accepted by an accountable person.
3. AI may interpret and propose; deterministic code constructs, validates and enforces.
4. Policy checks are generated from approved decisions and controls, but remain visible on the Canvas.
5. The Resident Experience is not a second operational workflow. It is a published projection of the approved procedure and runtime access model.
6. Connector installation does not imply resident-runtime access.
7. Strong identity assurance does not grant access to every service record.
8. Resource bindings such as rent account, benefits claim, property, case or licence remain scoped.
9. A procedure may strengthen centrally governed access requirements but cannot weaken them.
10. Published service releases are immutable and pin all material versions.

## Delivery sequence

### Wave 0: Product coherence

- PRD 00

### Wave 1: Foundational contracts

- PRD 01
- PRD 03
- PRD 06
- PRD 07

### Wave 2: Exceptional service creation

- PRD 02
- PRD 04
- PRD 05

### Wave 3: Complete runtime experience

- PRD 08
- PRD 09

### Wave 4: Safe operation and continuous maintenance

- PRD 10

## Programme definition of done

A knowledgeable service owner can take governed source material and connected-system capabilities, generate a credible first procedure onto the Canvas, make local operational changes, prepare a coherent Resident Experience, verify progressive authentication and resource binding, test normal and exceptional routes, and publish a complete service without reconstructing the policy as a form or manually wiring every obvious checkpoint.
