# 02. Train, policy, cases and runtime access

This module covers the configuration that must exist before a procedure can be safely generated or built.

The objective is to turn a collection of documents and systems into a governed service model:

```text
Sources
→ policy interpretation
→ approved controls
→ business decisions
→ required facts
→ case and capability requirements
→ editable suggested procedure
```

---

## 1. Train is not a document store

The purpose of Train is to establish what the service knows, what has authority and what behaviour must be governed.

A document can play several roles:

| Source role | Example | Typical effect |
|---|---|---|
| Legislation | Housing legislation | Establishes binding duties and prohibitions |
| Statutory guidance | Government implementation guidance | Explains interpretation and expected practice |
| Local policy | Council damp and mould policy | Defines local routes, ownership and thresholds |
| Procedure or SOP | Repairs triage procedure | Describes operational steps and hand-offs |
| Service standard | Contact or response standard | Establishes communication and timing expectations |
| Data-protection rule | Local privacy and retention policy | Constrains collection, access and exposure |
| Safeguarding guidance | Adult or child safeguarding procedure | Defines review and escalation conditions |
| Knowledge article or FAQ | Resident information | Supports explanation but should not silently create binding policy |
| Website | Published service content | Supports answers and discovery; authority depends on governance |
| Prior case evidence | Resolved cases and complaints | Useful for improvement, not automatically binding |

### Consultant practice

For every source, record:

- title;
- owner;
- authority and precedence;
- jurisdiction;
- effective date;
- review or expiry date;
- service areas;
- whether it is binding, interpretive or evidential;
- whether resident citations are permitted or required;
- sensitivity and retention.

A source without ownership or validity should not silently drive a live service.

---

## 2. Build a policy pack

A policy pack groups the sources that apply to a service or procedure. It is the governed context used for analysis and deterministic compilation.

### Recommended sequence

1. Add the source files or synchronised webpages.
2. Confirm extraction and indexing completed.
3. Classify each source by role and authority.
4. Add the applicable sources to a draft policy pack.
5. Run policy-pack analysis.
6. Review source-linked proposals.
7. Resolve conflicts and low-confidence interpretations.
8. Accept appropriate controls.
9. Add owners and target decisions.
10. Publish the pack and compile its decision model.

### What analysis may propose

- Must controls;
- Must-not controls;
- Requires-review controls;
- required facts;
- applicability conditions;
- decision outputs;
- severity and violation behaviour;
- accountable role;
- resident facts and question suggestions;
- procedure stages;
- integration capability requirements.

### What the human must decide

- whether the interpretation is correct;
- whether the source is binding;
- how conflicting sources are resolved;
- which local operational choice applies;
- who owns exceptions;
- whether a decision may be delegated;
- whether resident-facing language is appropriate.

AI proposals are not executable controls until accepted.

---

## 3. Controls and business decisions

A control is an atomic rule. A decision is the business question that groups the controls and produces an operational outcome.

### Example

**Decision:** Determine the investigation route.

**Controls:**

- Must route immediate danger to the emergency response.
- Must consider household vulnerability before priority is assigned.
- Must not close the report solely because the visible mould area is small.
- Requires review where temporary accommodation may be needed.

**Required facts:**

- hazard type;
- immediate danger;
- affected rooms;
- household vulnerabilities;
- accommodation and tenure context.

**Outcomes:**

- emergency response;
- urgent inspection;
- standard investigation;
- human review.

### Good decision design

A decision should:

- be understandable to an operational manager;
- have a stable semantic key and human-readable label;
- identify its required facts;
- have explicit outcomes;
- show the controls that influence it;
- define missing-data behaviour;
- define the review owner.

Avoid exposing raw keys such as `communication.issue` as the primary user experience. The key supports stable execution; the label and question support human understanding.

---

## 4. Facts: ask, retrieve, confirm, derive or assign

Every fact in a service should have an acquisition mode.

| Mode | Use when | Example |
|---|---|---|
| **Ask** | The resident is the best or only source | “Which rooms are affected?” |
| **Retrieve** | An authoritative connected system can supply it safely | Property UPRN from MRI Housing |
| **Confirm** | The system has a value, but resident confirmation is prudent | “Is this still your current address?” |
| **Derive** | A deterministic rule or AI step produces it from other facts | Risk category from validated answers |
| **Staff** | It requires professional or internal assessment | Surveyor diagnosis |
| **Human review** | Evidence is conflicting or judgement is required | Temporary accommodation suitability |
| **Not required** | The field does not contribute to a decision, action, case or communication | Remove it from the journey |

### The minimum-information test

A resident-facing question should support at least one of:

- a policy decision;
- a connector input;
- a mandatory case property;
- an assurance requirement;
- an evidence requirement;
- a communication or accessibility need;
- an operational action.

If it supports none of these, challenge why it is being asked.

---

## 5. Design the case before the final procedure

A case type defines the durable record that operational staff will use after or during the automated flow.

### Case-type design checklist

- name and stable key;
- purpose and service area;
- statuses and permitted transitions;
- required and optional properties;
- data types and allowed values;
- priority model;
- assignment model;
- deadlines and SLA rules;
- tasks and evidence;
- layout and permissions;
- publication version.

### Property design principles

1. Use human-readable labels.
2. Generate technical keys automatically where possible.
3. Use typed fields instead of one large notes field.
4. Capture facts that support work, reporting or evidence.
5. Do not duplicate authoritative data without a reason.
6. Separate resident statements from professional findings.
7. Treat sensitivity and retention explicitly.
8. Preserve the property key after publication.

### Mapping into a case

The Autonomy CreateCase node can map:

- case title;
- summary;
- priority;
- initial status;
- primary party;
- primary location;
- external reference;
- typed case properties.

At runtime it revalidates the selected published case-type version. Missing required properties, invalid allowed values or a changed schema block the write rather than silently creating an incomplete case.

Use dry-run while developing mappings. The live action is idempotent to the execution and node.

---

## 6. Identity assurance is only one dimension

Use identity levels as a measure of confidence in the person, not as a universal permission token.

| Level | Meaning | Illustrative methods |
|---|---|---|
| **I0** | Anonymous | No verification |
| **I1** | Context established | Address, UPRN, case reference |
| **I2** | Person or relationship matched | Matching account details |
| **I3** | Verified person or trusted contact | OTP to registered mobile/email, authenticated council account |
| **I4** | Strongly verified identity | Strong identity provider or equivalent process |

A person at I4 may still have no verified relationship to a Housing account, Benefits claim or Council Tax account.

---

## 7. Service relationships and resource bindings

A runtime session should carry a set of scoped claims.

```text
Identity
- Person strongly verified

Verified contact
- Registered mobile verified

Service relationships
- Benefits claimant verified

Resource bindings
- Benefits claim CLM-48291 verified
- Rent account not established
- Housing tenancy not established
```

If the resident then asks for a rent balance, the correct response is not to repeat full identity verification and not to grant access automatically. The service asks only for the missing Housing relationship or rent-account binding.

### Access formula

```text
Access allowed =
identity assurance
+ applicable service relationship
+ exact resource binding where needed
+ runtime-scope permission
+ field-exposure permission
+ action-specific confirmation
```

### Typical resource bindings

- property;
- tenancy;
- rent account;
- Benefits claim;
- Council Tax account;
- repair;
- case;
- payment agreement;
- planning application.

---

## 8. Runtime capability access policies

The runtime access foundation supports these scopes:

- `resident_experience`;
- `procedure`;
- `staff`;
- `background`;
- `reporting`.

A capability policy can specify:

- allow, deny, allow with filtering or human-only;
- minimum identity assurance;
- required relationships;
- required resource bindings;
- accepted proof methods;
- permitted and prohibited fields;
- fallback behaviour;
- purpose;
- version and owner.

### Example: retrieve rent balance

| Setting | Value |
|---|---|
| Capability | `account.read_rent_balance` |
| Resident runtime | Allowed |
| Procedure runtime | Allowed |
| Minimum identity | I3 |
| Relationship | Housing tenant |
| Resource binding | Exact rent account |
| Accepted proof | Rent-account reference, authenticated housing account, staff-assisted verification |
| Permitted fields | current balance, due date |
| Prohibited fields | internal recovery notes, fraud indicators, officer comments |
| Missing requirement | Step up |

### Default-deny rule

Where no published policy applies, the access evaluator returns deny. This is the correct default for sensitive capabilities.

### Important current implementation boundary

The runtime capability policy tables, evaluator and `runtime-capability-authorize` gateway exist. The gateway can resolve scoped claims, return step-up requirements, filter output fields and write access-decision evidence.

However, the current STAR executor does **not yet automatically call the gateway before every Data Source or System Update node**. Until that wiring is complete:

- treat the policies as the intended control boundary;
- configure them now so services are ready for enforcement;
- do not assume the existence of a policy automatically protects an otherwise directly configured connector node;
- apply equivalent restrictions in node configuration, Resident Experience design and operational permissions;
- test the gateway independently for sensitive use cases;
- document the remaining enforcement dependency in the release record.

A consultant must not represent the future automatic enforcement as already universal.

---

## 9. Authentication methods

The organisation may configure methods that issue particular claim types and strengths.

Examples include:

- address and postcode;
- UPRN;
- case reference;
- rent account reference;
- claim reference;
- date of birth or partial matching data, where permitted;
- OTP to registered mobile;
- OTP to registered email;
- council account;
- GOV.UK One Login;
- Yoti;
- staff-assisted verification;
- explicit action confirmation.

For every method, document:

- provider;
- strength;
- claims issued;
- service areas supported;
- expiry;
- retry and lockout behaviour;
- accessibility fallback;
- evidence retained;
- prohibited storage, especially raw secret proof values.

---

## 10. From governed inputs to a suggested procedure

For an empty draft procedure, Autonomy can use the published policy model and policy-analysis blueprint to propose a first executable Canvas.

The generator may propose:

- conversation trigger;
- policy checks;
- Continue and Needs review routes;
- human-review nodes;
- connector capability placeholders;
- system reads and updates;
- communication stages;
- completion.

Every generated item includes origin and provenance and is marked as suggested.

### Safety rules

- It only applies to an empty draft Canvas.
- It does not overwrite an existing or live procedure.
- It requires a selected policy pack and at least one decision.
- Connector placeholders may remain unconfigured until a real connection and mapping are selected.
- The service designer must review the result on the Canvas.

Generation removes blank-canvas effort. It does not remove accountable design.

---

## 11. Worked example: damp and mould

### Governed sources

- applicable legislation;
- statutory guidance;
- local damp and mould policy;
- emergency repairs policy;
- vulnerability and safeguarding guidance;
- contact standard;
- data-protection rules.

### Decisions

- immediate danger;
- emergency versus standard route;
- vulnerability priority;
- need for human review;
- inspection or repair action;
- communication requirements.

### Facts

| Fact | Acquisition |
|---|---|
| Address or UPRN | Ask or property lookup |
| Existing tenancy/property IDs | Retrieve from MRI |
| Hazard type and location | Ask |
| Immediate safety risk | Ask early |
| Children or vulnerable occupants | Ask or retrieve with appropriate exposure controls |
| Existing job | Retrieve from MRI |
| Professional diagnosis | Staff |
| Contact preference | Ask/confirm |
| Evidence/photo | Ask where supported by the experience |

### Case

Housing Hazard case with status, hazard facts, vulnerability context, property, evidence, priority, deadlines, tasks and linked execution.

### Assurance

A new hazard report may require only property context. Viewing an existing case or sensitive tenancy information may require stronger identity, relationship and resource binding.

### Suggested Canvas

```text
Conversation trigger
→ immediate-risk check
→ MRI property/tenancy lookup
→ collect unresolved facts
→ Policy check: determine route
→ Autonomy CreateCase
→ MRI create job or append note
→ GOV.UK Notify confirmation
→ End
```

### Human review

Use Gatekeeper or a case task where the policy outcome requires professional judgement. Do not use the Conversation Escalation stub as proof that a real team transfer occurred.

---

## 12. Governance acceptance checklist

Before procedure construction is considered ready:

- [ ] All binding sources have authority, owner and dates.
- [ ] Conflicts have been resolved or explicitly routed to review.
- [ ] Controls are human-approved.
- [ ] Decisions have human-readable labels and outcomes.
- [ ] Every required fact has an acquisition method.
- [ ] Resident questions pass the minimum-information test.
- [ ] A published case type exists where durable work is required.
- [ ] Required connectors have truthful runtime status.
- [ ] Sensitive capabilities have an access-policy design.
- [ ] Identity and resource binding are treated separately.
- [ ] Accepted authentication methods and fallback routes are known.
- [ ] Owners exist for human review and operational exceptions.
- [ ] The suggested procedure has been reviewed on the Canvas.
