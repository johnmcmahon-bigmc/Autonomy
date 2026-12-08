# PRD 01 — Service Authoring lifecycle and information architecture

## Problem

The existing Guided Setup mixes generated design, decisions, build mechanics and assurance into a sequence that does not reflect how a service is actually designed. In particular, the detailed Service Plan is generated before the linked Procedure's input contract is understood, even though those inputs materially determine the Resident Experience.

The current UI also duplicates concepts across Service design, Decisions to confirm, Build and Test and publish, while exposing internal concepts such as policy-pack creation and hard-coded assurance scenarios.

## Goal

Create one comprehensible authoring lifecycle in which upstream design inputs precede authored experience and release.

## Canonical tabs

### 1. Outcome

Purpose: define the named service outcome.

Must show:
- service name and description;
- audience at a high level;
- completed outcome;
- optional explicit local instructions.

### 2. Training & Guidance

Purpose: govern the Service.

Must allow:
- linking/unlinking governing sources;
- adding documents;
- seeing source status/readability/authority;
- regenerating derived controls after source changes.

Do not expose "create policy pack" as a required user task. Policy pack and decision-model compilation are internal governed artefacts.

### 3. Connectors

Purpose: define available systems and capabilities.

Must allow:
- add connector to Service;
- remove connector from Service;
- edit "How this app will be used";
- show real connector names, icons and relevant reads/updates;
- distinguish connected/configured/available.

### 4. Procedure

Purpose: define the operational work started by the Service.

Must show:
- linked Procedure name and publication status;
- trigger relationship, e.g. "When Housing Complaints is submitted";
- required Procedure inputs derived from the invocation contract;
- output/actions expected from the Procedure;
- missing input mappings;
- Open Procedure action;
- Create/Link Procedure action where none exists.

The Procedure may occur after the Resident Experience at runtime, but it precedes detailed experience authoring because its inputs define what information must be acquired.

### 5. Service Designer

Purpose: review Autonomy's proposed operating design and make material decisions.

Sections:
- service stages;
- information required;
- decisions and rules;
- timers and deadlines;
- access & permissions;
- communications, exceptions and hand-offs.

"Decisions to confirm" are incorporated into the relevant section rather than a separate tab.

### 6. Resident Experience

Purpose: deterministically author the exact citizen-facing journey.

This tab is authoritative for ordering, wording, controls, acquisition methods, conditionality and submission mapping. AI suggestions are a draft only.

### 7. Publish to Preview

Purpose: compile and expose one governed preview release.

Must:
- show deterministic readiness blockers;
- publish required immutable artefacts;
- expose the resulting versions;
- provide Open Preview after success.

## Remove from primary lifecycle

- Separate Build tab.
- Separate Decisions to confirm tab.
- Hard-coded Assurance scenarios.
- Policy-pack creation as a business-user step.
- Generation quality percentages presented as release quality.

## Navigation behaviour

On desktop: seven horizontally scrollable tabs with clear active state and compact readiness badges.

On mobile: the same order with horizontal scrolling; no nested second navigation layer.

The author may revisit any completed tab. Changing an upstream input marks downstream generated material stale, but does not silently overwrite manual Resident Experience edits.

## Acceptance criteria

- The tab labels and order are exactly the canonical seven.
- Procedure is visible before Service Designer and Resident Experience.
- There is no hard-coded Assurance step in the primary flow.
- Publish to Preview surfaces actual blockers and an Open Preview action after publication.
- Existing Services continue to load; legacy stage keys are mapped to the nearest new tab rather than breaking deep links/state.