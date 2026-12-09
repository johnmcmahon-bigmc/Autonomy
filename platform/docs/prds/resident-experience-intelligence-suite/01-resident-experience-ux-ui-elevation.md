# PRD 01: Resident Experience UX/UI Elevation

**Status:** Implementation-ready  
**Depends on:** Resident Experience Authoring Suite, latest Service Design projection, published Procedure input contract  
**Primary surfaces:** Service Builder → Resident Experience, resident preview

## 1. Problem

The current workspace exposes the fact/acquisition model but still looks too much like a form builder. Long expanded cards dominate; connector use is hard to scan; and response format/component choice is not sufficiently first-class.

## 2. Outcome

Create a compact journey designer where a business user can immediately see, from persisted journey data:

- ordered resident interaction;
- goal/purpose;
- response format;
- reusable component where present;
- actual connector/Autonomy capability powering it;
- mapped semantic/Procedure output;
- review/submission/Procedure boundary.

Details are progressively disclosed. All editable rows load collapsed.

## 3. No-hardcoding rule

This PRD inherits the suite-wide no-showcase rule. Specifically:

- row counts and journey summaries are calculated from the current draft, never constants;
- response choices come from persisted `uiAction.options`, Service Design output or explicit designer input;
- a connector logo/name appears only when the fact/component is actually bound to that connector/capability;
- component availability is calculated from actual fact metadata and selected approved capabilities;
- preview never fabricates connector records. It uses a configured real/test connector path or shows that the interaction cannot currently be previewed;
- no Housing Complaints-specific step, choice set or connector mapping exists in generic production code.

## 4. Information architecture

Keep two top-level views:

1. **Journey** — ordered resident-facing journey plus fixed review/submission events.
2. **Submission data** — all active semantic outputs and their actual acquisition/provenance/mapping.

Add one compact **Journey Intelligence** disclosure. Do not add Step Intelligence.

## 5. Ordered journey overview

Each collapsed row shows only data that exists for that step:

| Element | Behaviour |
|---|---|
| Sequence | Stable order plus reorder affordance. |
| Interaction | Resident-facing wording/title. |
| Response format | Derived from persisted interaction configuration. |
| Component | Shown only when a reusable component is configured. |
| Powered by | Shown only from actual connector/Autonomy metadata. |
| Goal | Persisted/generated purpose/goal, if present. |
| State | Required/optional/conditional/readiness when meaningful. |
| Action | Expand/overflow. |

Use restrained semantics: teal/green resident/resolved; blue connector; purple AI-generated/recommended; amber unresolved/human judgement; red blocker.

Fixed events remain visible: applicable assurance, review, submit, Procedure start and completion.

## 6. Expanded editor

An expanded step exposes:

- Goal/purpose;
- Response format;
- Component;
- Powered by/capability where actually bound;
- Review behaviour;
- Procedure input/semantic key;
- resident-facing wording;
- help text;
- actual persisted option preview where applicable;
- required/optional/conditional state;
- provenance/recommendation state where available.

Raw IDs remain secondary diagnostic information.

## 7. Response formats

Supported generic product primitives:

- Conversation/free text;
- Smart choices;
- Structured form;
- Verification/record confirmation;
- Evidence upload;
- Date/time;
- Contact details;
- Confirmation/acknowledgement.

These are product component types, not service content. Generation recommends the format from actual Service Design, source evidence, selected capabilities and Procedure inputs. Designer override remains subject to validation.

## 8. Reusable components

A component is a reusable service primitive that can declare UI behaviour, semantic inputs/outputs, capability requirements, assurance, AI interpretation policy and fallback behaviour.

The generic registry may include component types such as address lookup, record lookup/confirmation, contact details, choices, conversation, evidence upload, appointment selection, date/time, confirmation and review/submit.

Connector-specific instances are **not** hardcoded. A connector-powered component becomes available only when current Service configuration provides a compatible approved capability or a genuinely implemented safe fallback.

## 9. Add step

`Add step` uses progressive disclosure:

- **Ask a question**: create an explicit designer-owned resident interaction.
- **Choose a component**: select from components actually available to this Service.
- **Autonomy recommend**: appears only when the real Journey Intelligence recommendation path is implemented; it must invoke that path rather than adding a canned step.

The component browser groups available items dynamically, for example Recommended, Connector-powered, Data capture, Verification, Uploads and Contact. Empty groups are not shown.

## 10. Connector visibility

Connector identity appears only when persisted journey/acquisition metadata resolves to a selected connector/capability. The UI should resolve supplier branding through the existing integration/connector catalogue rather than duplicate vendor-specific presentation logic.

## 11. Preview

Preview uses the exact draft journey/contract version. Connector-backed interactions may display external data only when returned by the configured preview/test connector path. If no executable path exists, show a clear unavailable state. Never manufacture a plausible record for presentation.

## 12. Journey Intelligence disclosure

At journey level, derive and show only what can be calculated from the draft/configuration:

- interaction and semantic-fact counts;
- acquisition distribution;
- actual connector use and purpose;
- AI-enabled interactions where configured;
- conditional/fallback routes;
- human-support conditions;
- minimum sufficient information condition;
- Procedure trigger/hand-off summary.

No chain-of-thought and no per-step intelligence drawer.

## 13. Acceptance criteria

1. Editable journey rows load collapsed.
2. Row metadata is derived from actual draft/component/capability state.
3. Connector identity is never inferred merely from the service domain or label text.
4. Smart choices display only persisted/generated options.
5. Generic component types can be selected; connector-specific availability is capability-driven.
6. Add Step contains no canned service-specific content.
7. `Autonomy recommend` is absent until the real recommendation path exists, then calls that path.
8. Preview cannot display fabricated connector data.
9. Submission boundary remains visible and authoritative.
10. No Step Intelligence surface is introduced.