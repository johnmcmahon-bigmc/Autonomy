# PRD 03 — Deterministic Resident Experience authoring

## Goal

Make the exact resident journey visible, understandable and deterministically editable. AI creates a first draft; the Service designer owns the published journey.

## First-class tab

Resident Experience is a primary Service-authoring tab, not a secondary sheet hidden behind Build or Review Experience.

The tab must make five things obvious:

1. the exact ordered journey;
2. what happens at each step;
3. whether information is asked, retrieved, confirmed, derived, evidenced or supplied later;
4. what the resident may edit;
5. the exact submission payload available to the Procedure.

## Journey model

Display one authoritative sequence including both editable and governed events, for example:

1. Safety check
2. Identify/confirm property
3. Retrieve tenancy and existing records
4. Ask observable resident facts
5. Capture evidence
6. Derive/confirm classification
7. Offer appointment where appropriate
8. Step-up verification where required
9. Review information
10. Submit Service
11. Procedure invocation
12. Confirmation/next steps

Each item shows:
- order;
- title and resident-facing purpose;
- type/control;
- acquisition method;
- semantic fact keys produced/used;
- conditional status;
- required/optional;
- verification dependency;
- Procedure input satisfied.

## Editing

The designer may:
- move eligible steps earlier/later and use drag-and-drop where available;
- add a question/control from a component library;
- remove an AI-proposed optional step;
- edit title, wording, help text, choices and validation;
- change required/optional where policy/Procedure constraints permit;
- change Ask/Retrieve/Confirm/Derive/Evidence/Staff/Human Review;
- add conditions and branches;
- define a no-evidence/failure route;
- configure review echo/redaction;
- map semantic output to a Procedure input.

The system must constrain unsafe reordering such as:
- protected data before verification;
- appointment selection before availability retrieval;
- submission before review where review is required;
- completion before submission;
- a derived fact before its dependencies are available.

## Manual override authority

Once a designer manually edits a journey item, regeneration must not silently overwrite it.

Regeneration must offer a comparison/diff with options to:
- keep current;
- accept proposed change;
- accept all non-conflicting changes.

## Submission data view

Provide a persistent Submission data sub-view containing one row per semantic output:

- semantic key;
- resident-friendly label;
- value type;
- source/acquisition method;
- required/conditional;
- sensitive classification;
- resident editable at review?;
- available after which journey step;
- mapped Procedure input;
- mapping/readiness status.

The Service Submission Canvas node must expose the same published contract so downstream nodes see the identical semantic data.

## Procedure input coverage

Resident Experience must begin from the linked Procedure's required inputs.

For each required input, the designer can see whether it is:
- satisfied by a resident question;
- retrieved from a connector;
- confirmed from known data;
- derived from upstream facts;
- captured as evidence;
- supplied by staff/human review;
- unresolved.

Unresolved mandatory inputs block publication.

## Acceptance criteria

- A designer can see the actual runtime order without opening technical JSON.
- Eligible items can be reordered and the persisted draft order changes accordingly.
- Manual edits survive Service Architect regeneration unless explicitly accepted.
- Submission data shows every semantic field and its Procedure mapping.
- The Service Submission node and Resident Experience show the same published input contract.
- Required unmapped Procedure inputs block Publish to Preview.