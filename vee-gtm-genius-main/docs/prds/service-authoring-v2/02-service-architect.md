# PRD 02 — Procedure-aware Service Architect and GPT-5.6 Sol

## Decision

All Service Architect generation and corrective review MUST use **OpenAI GPT-5.6 Sol** (`openai/gpt-5.6-sol`).

This is the highest-value generative flow in Autonomy. Cost optimisation must not downgrade the model. The model identifier is pinned in code so a stale environment variable cannot silently change the design model.

## Problem

The Service Architect currently generates a detailed Service Plan using outcome, linked sources and connectors, but only weak Procedure context. This permits a resident journey to be proposed before the system understands the data the downstream Procedure needs.

Existing quality scoring also rewards arbitrary structural volume such as minimum component counts rather than semantic coherence and release readiness.

## Inputs

The Service Architect receives only:

1. Service outcome and explicit local instructions.
2. Governing sources explicitly linked to this Service.
3. Connectors explicitly included in this Service and their approved capabilities.
4. Linked Procedure contract(s):
   - procedure ID/key/name;
   - trigger relationship;
   - invocation contract version/status;
   - required inputs/facts;
   - value type;
   - required/conditional status;
   - sensitivity/echo policy where available;
   - expected outputs/actions where available.
5. Approved Service Area configuration necessary to interpret those inputs.

It must not use:
- unlinked Service Area policies as governing material;
- prior generated plans as policy truth;
- unrelated Service templates;
- connector capabilities as evidence of a legal obligation.

## Required generation behaviour

The model must reason in this order:

1. Understand the outcome and governing sources.
2. Understand the Procedure and its required inputs.
3. Determine which Procedure inputs can be retrieved, confirmed, derived, asked, evidenced, staff-captured or human-reviewed.
4. Propose the minimum sufficient Resident Experience.
5. Propose operating stages, rules, timescales, access, communications and exceptions.
6. Identify uncertainties as explicit designer decisions/readiness gaps.

The model must never ask the resident for a staff-only or system-retrievable value solely to satisfy a Procedure input.

## Output contract

The design output remains structured and versioned, but should be interpreted as a proposal containing:

- service stages;
- required information and acquisition method;
- decisions/rules;
- timers/deadlines;
- connector uses;
- communications/exceptions/handoffs;
- proposed Resident Experience components;
- authentication/access proposal;
- source and Procedure-input provenance;
- explicit decisions/gaps.

## Quality/readiness semantics

Remove arbitrary checks such as "at least 8 resident interactions".

Generation assessment should flag concrete issues such as:

- required Procedure input has no acquisition source;
- duplicate semantic fact keys;
- a resident is asked for a staff-only fact;
- a protected fact is displayed before required verification;
- resident journey lacks review/submission boundary where the Service submits consequential work;
- connector capability referenced but connector not included;
- deadline lacks linked policy source;
- generated component lacks source/outcome/Procedure rationale;
- governing source is unreadable.

UI language should use **Generation assessment** or **Readiness**, not claim end-to-end quality from a heuristic percentage.

## Model execution

- Primary model: `openai/gpt-5.6-sol`.
- Corrective reviewer: `openai/gpt-5.6-sol`.
- Route: current supported OpenAI gateway route.
- Record model ID, prompt version and revision count in provenance.
- If the model is unavailable, fail visibly. Do not silently fall back to a cheaper model for Service Architect generation.

## Acceptance criteria

- Provenance always reports `openai/gpt-5.6-sol` for Service Architect generation/review.
- Service generation uses linked Procedure input data where a Procedure exists.
- Required Procedure inputs appear in the generated information plan or an explicit readiness gap.
- No arbitrary minimum component count pads the resident journey.
- The generation endpoint fails rather than silently switching to a lower model.