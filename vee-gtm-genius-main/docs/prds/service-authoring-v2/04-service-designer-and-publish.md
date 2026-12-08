# PRD 04 — Service Designer simplification and Publish to Preview

## Service Designer objective

The Service Designer is the concise business-facing interpretation of the Service, not a long model-debug report.

## Canonical sections

Use one reusable expandable-section component for every section:

1. Service stages
2. Information required
3. Decisions and rules
4. Timers and deadlines
5. Access & permissions
6. Communications, exceptions and hand-offs

Each collapsed header shows:
- section name;
- short description;
- count;
- readiness/decision badge when action is required;
- one consistently positioned chevron.

Visual contract:
- white background;
- light neutral border or no border;
- one border radius;
- one padding scale;
- one heading style;
- one description style;
- no black/heavy outlines;
- no card-inside-card decoration unless information semantics require it.

## Consolidated Access & permissions

Replace duplicative audience/authentication/access panels with one section covering:

- who may start the Service;
- default authentication level;
- configured ways to verify;
- which protected facts/actions require step-up;
- what each authentication level may see/do;
- record-level linking/entitlement where required.

Resident Experience renders verification at the appropriate journey position based on these rules.

## Decisions

There is no separate Decisions to confirm tab.

A proposed value needing confirmation is marked inline in the relevant section with:
- decision required;
- why it matters;
- recommended value;
- source/procedure rationale;
- confirm/change action.

## Generation provenance

"How this plan was created" is not part of the primary scroll. Expose a secondary **Why this design?** drawer/disclosure containing:

- exact linked governing sources;
- exact connectors considered, by connector name/icon and relevant use;
- linked Procedure/contract;
- model and prompt version;
- revision history;
- source references and technical model output.

Never display repeated anonymous bullets such as "Used or explicitly considered in the plan".

## Readiness language

Do not display a heuristic score as "quality".

Use actionable status such as:

`3 decisions need confirmation · 1 Procedure input has no source · 1 connector requires configuration`

Optionally retain a generation-completeness score inside provenance/diagnostics, clearly labelled as such.

## Publish to Preview

Remove hard-coded Assurance from the primary authoring flow.

Publish to Preview runs deterministic checks:

- Service outcome complete;
- at least one readable governing source where governance is required;
- linked Procedure exists and is publishable;
- Service-linked trigger is correct;
- every required Procedure input has a valid source/mapping;
- Resident Experience has a valid journey and submission boundary;
- no duplicate semantic fact keys;
- conditions reference available facts;
- no protected value is exposed before required verification;
- required connectors are selected and configured;
- write capabilities required by Procedure are available;
- published invocation contract can be compiled;
- no unresolved blocking designer decisions.

If ready:
1. compile/publish immutable Resident Experience contract;
2. compile/publish Procedure invocation contract as required;
3. publish Service release to Preview;
4. display release/version details;
5. display **Open Preview** button.

If not ready, show blockers grouped by tab with direct navigation links.

## Acceptance criteria

- Every Service Designer section uses the same expandable component and visual styling.
- Access/authentication appears once in the main design surface.
- Provenance names real connectors and is secondary to design content.
- No hard-coded assurance scenario is required to preview a Service.
- Publish is blocked only by real deterministic readiness failures.
- A successfully published Service exposes Open Preview immediately.