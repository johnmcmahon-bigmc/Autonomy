# PRD 04: Service Plan and Preview Readiness

**Status:** Implementation-ready  
**Primary surfaces:** Guided Service Setup, Service Plan, Preview Experience

## 1. Problem

The Service Plan currently combines summary, policy-derived stages, information, connectors, evidence, human reviews, resident interactions and access design in a long mixed layout. Some lower sections are expandable while upper generated sections remain permanently open. The most decision-critical content, the actual resident journey and submission relationship, is not prominent.

Preview Experience also lists Procedures using live and discoverable flags without requiring a published invocation contract. A capability may therefore look ready but fail immediately when selected. The frontend then displays the generic Supabase message “Edge Function returned a non-2xx status code” rather than the actionable runtime error.

Finally, the generation score measures structural coverage rather than end-to-end release quality. A plan can receive 100/100 while containing duplicate interactions, inconsistent acquisition methods or no runnable published contract.

## 2. Outcome

The Service Plan becomes a concise summary with every detailed area in a consistent expandable panel. It distinguishes:

- generated service-design completeness;
- designer-confirmed resident journey;
- Procedure and connector configuration readiness;
- publication readiness;
- preview runtime readiness.

Preview only offers runnable capabilities. Draft and incomplete capabilities remain visible to designers through readiness diagnostics, not as clickable resident options.

## 3. Service Plan information architecture

Keep permanently visible:

- Service outcome and summary;
- high-level counts;
- generation assessment;
- blocking release issues;
- the primary actions: Review Resident Journey, Review Submission and Open Canvas.

Render all detailed sections as full-width expandable panels:

1. Resident journey;
2. Service stages;
3. Required information;
4. Timers and deadlines;
5. Connectors;
6. Evidence and uploads;
7. Human reviews;
8. Authentication and record access;
9. Who can use the Service;
10. What they can see and do;
11. When verification is needed;
12. Submission and Procedure;
13. How this plan was created.

The Resident journey and Submission and Procedure panels open by default until the Service is release-ready.

Every collapsed header includes a useful summary, for example:

- `Resident journey · 12 interactions · 2 conditional routes`;
- `Required information · 3 retrieved · 4 asked · 2 derived`;
- `Connectors · 3 selected · 2 require configuration`;
- `Submission and Procedure · Not ready · contract unpublished`.

## 4. Resident journey projection in the Service Plan

The Service Plan must not create a second editable journey model. It projects:

1. the published Resident Experience contract where one exists;
2. otherwise the active Resident Experience draft;
3. otherwise the generated Service Plan recommendation clearly labelled Proposed.

The panel shows the ordered sequence, acquisition method and conditional routes. Editing opens the authoritative Procedure Resident Experience workspace.

Where generated and authoritative content differ, show:

> The Resident Experience has changed since this Service Plan was generated. The published contract is authoritative.

## 5. Acquisition consistency

Presentation code must recognize the generated architect field names and compiled contract shape:

- `acquisition.mode`;
- `acquisitionMethod`;
- `acquisition_method`;
- legacy `method`, `source` or `howObtained` only as compatibility fallbacks.

Normalize display values:

| Generated value | Business label |
|---|---|
| `retrieve` | Retrieve |
| `confirm` | Retrieve and confirm |
| `derive` | Derive |
| `ask` | Ask resident |
| `evidence` | Resident evidence |
| `staff_capture` / `staff` | Staff supplied |
| `human_review` | Human review |
| `assurance` | Captured during verification |
| `not_required` | Not required |

A mismatch between plan and contract is displayed as a readiness issue, not silently resolved to Ask.

## 6. Readiness model

Replace the single ambiguous quality statement with four states:

| State | Meaning |
|---|---|
| Generation completeness | Source, connector and required-section coverage of the generated proposal. |
| Design review | Whether the resident journey, access and mappings have been confirmed. |
| Procedure readiness | Whether Canvas nodes, capabilities and human-review paths are configured. |
| Release readiness | Whether compatible immutable Service and Procedure contracts can be published and run. |

“100/100” may remain for generation completeness, but the product must not say “quality checks passed” when release readiness fails.

Blocking semantic checks include:

- duplicate resident interactions;
- acquisition conflicts;
- resident questions a resident cannot know;
- missing or unconfigured required connector capability;
- no published or publishable invocation contract;
- Service submission mapping incomplete;
- Service-invoked Canvas missing its entry node or downstream operational action;
- verification required but no published method configured.

## 7. Preview capability eligibility

A resident preview capability is eligible only when:

- the Procedure is live;
- it is discoverable for the selected channel;
- a published invocation contract exists;
- the contract is compatible with the Procedure and Service relationship;
- the Procedure has an executable STAR definition;
- the contract is not superseded or withdrawn.

The capability query should enforce this in the data layer or use a dedicated RPC/view rather than fetching every live Procedure and allowing the runtime to fail later.

Designer-only diagnostics may list excluded capabilities with reasons:

- Resident contract not published;
- Procedure not live;
- Channel not enabled;
- Service submission mapping incomplete;
- Procedure release unavailable.

## 8. Actionable runtime errors

The frontend invocation hook must extract the Edge Function response body before falling back to the SDK message. Known errors are translated into business language:

| Runtime error | Resident preview message |
|---|---|
| No published contract | This Service does not have a published resident experience yet. |
| Contract no longer available | The published version changed. Start a new preview session. |
| Procedure unavailable | This Service is temporarily unavailable because its Procedure is not live. |
| Mapping/validation error | The Service configuration is incomplete. Review the submission mapping. |

Technical detail remains available in a disclosure for authorised users and logs retain the original error.

## 9. Acceptance criteria

1. Every detailed Service Plan area uses the same expandable panel pattern.
2. Resident journey and Submission and Procedure are visible as first-class panels.
3. The ordered journey is sourced from the authoritative draft or published contract when available.
4. Generated acquisition methods do not default incorrectly to Ask.
5. The UI separates generation completeness from release readiness.
6. A 100/100 generation score cannot conceal a missing resident contract or unconfigured Procedure.
7. Preview suggestions contain only Procedures with a published compatible contract.
8. Selecting a valid capability starts the expected contract version.
9. An invalid direct start returns and displays a specific actionable error.
10. Designer diagnostics explain why an incomplete capability is excluded from preview.