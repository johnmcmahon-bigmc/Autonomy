# PRD 10: Service Simulation, Publication and Operational Assurance

**Status:** Proposed  
**Product area:** Test, Releases, Assurance and XFlow  
**Primary users:** Service owner, policy owner, delivery lead, assurance reviewer  
**Primary outcome:** Autonomy tests and publishes the whole governed service as one immutable release rather than treating policy, Canvas, experience, case and connector versions as separate operational concerns.

## 1. Problem

A procedure can appear valid in one editor while failing in another layer:

- policy decisions may lack required facts;
- a connector capability may be unavailable or denied;
- a Resident Experience may ask the wrong questions;
- a case field may have no acquisition path;
- a human-review route may not create a durable task;
- a communication may promise behaviour the procedure does not perform;
- authentication may prove identity but not bind the required account;
- a release may not pin all material versions.

The product needs one end-to-end release gate and a simulation model that tests service behaviour, access, resident experience and operational consequences together.

## 2. Product principle

> A service is releasable only when its policy, procedure, data access, assurance, experience, case behaviour and exceptional routes work as one versioned unit.

## 3. Release manifest

A release pins:

- organisation and service area;
- procedure and Canvas version;
- policy pack and source manifest;
- decision model;
- service-requirement model;
- approved controls;
- semantic-fact catalogue version;
- case-type version;
- connector capability versions;
- connector connection references by environment;
- runtime access-policy versions;
- authentication-method catalogue version;
- Resident Experience contract version;
- communication templates and channel configuration;
- model and prompt provenance;
- test suite and results;
- approving users and timestamps;
- deployment environment and status.

The manifest stores references and hashes, not raw secrets.

## 4. Readiness dimensions

### 4.1 Governance

- policy pack published;
- controls approved;
- decisions complete;
- unresolved conflicts absent;
- owners assigned.

### 4.2 Procedure

- graph valid;
- required routes connected;
- no unsupported node types;
- no self-invocation;
- human-review routes executable;
- no revoked capability.

### 4.3 Information

- every required decision fact has an acquisition path;
- no technical or staff-only field is incorrectly resident-facing;
- case mappings valid;
- sensitive data classified.

### 4.4 Access and assurance

- every protected capability has an effective access policy;
- accepted authentication or binding methods are available;
- field filtering defined;
- fallbacks valid;
- procedure does not weaken a minimum requirement.

### 4.5 Resident Experience

- safety and safeguarding gates occur at the right time;
- interactions use supported typed components;
- wording is understandable;
- no duplicate assurance questions;
- review and completion behaviour are valid;
- accessibility alternatives exist.

### 4.6 Operations

- case, task, notification and escalation destinations exist;
- deadlines and SLAs are configured;
- out-of-hours behaviour is resolved;
- monitoring and audit events are enabled.

## 5. Generated scenario suite

Autonomy generates scenarios from policy decisions, Canvas branches, access policies and case rules.

Required baseline scenarios:

1. Standard successful route.
2. Immediate safety or emergency route.
3. Vulnerability or adjusted-priority route.
4. Human review required.
5. Connector unavailable.
6. Connector returns no match.
7. Resident declines optional evidence.
8. Strong identity but missing resource binding.
9. Cross-service transition.
10. Authentication method unavailable.
11. Prohibited field requested.
12. Case creation failure.
13. Communication delivery failure.
14. Resident abandons and resumes.
15. Policy or access version change impact.

Additional scenarios are generated for every distinct material decision outcome.

## 6. Simulation engine

### 6.1 Inputs

- release candidate manifest;
- scenario facts and claims;
- connector mocks or test-environment adapters;
- current time and environment;
- expected outcomes.

### 6.2 Execution

Run the actual procedure executor against the pinned Canvas and contracts wherever possible.

For external systems:

- use deterministic adapter fixtures;
- use a configured sandbox;
- or perform a read-only test with explicit administrator permission.

Simulation must not write to production systems.

### 6.3 Assertions

Assert:

- node path;
- policy outcome;
- facts requested and reused;
- authentication and resource-binding behaviour;
- fields exposed;
- case and task actions;
- communications;
- completion content;
- audit and XFlow events;
- expected failure route.

## 7. Test authoring experience

### Generated tests

Display source and rationale. Users can accept, edit inputs or add expected outcomes.

### Manual tests

Service designers can add local operational scenarios.

### Golden-path benchmarks

Housing Damp and Mould remains a reference benchmark, but customer-specific commitments must not leak into other organisations.

## 8. Assurance workspace

Replace static assurance presentation with live evidence grouped by:

- policy coverage;
- procedure integrity;
- data and access;
- resident experience;
- case and human review;
- operational resilience;
- accessibility;
- security and privacy.

Each check shows:

- result;
- evidence;
- source versions;
- affected route;
- responsible owner;
- remediation action.

## 9. Publication workflow

1. Freeze release-candidate versions.
2. Compile Resident Experience.
3. Resolve effective access policies.
4. Generate scenario suite.
5. Run deterministic validation.
6. Run simulation.
7. Review warnings and required approvals.
8. Create immutable release manifest.
9. Deploy to selected environment.
10. Verify post-deployment health.

Live publication requires authorised approval. AI cannot approve or publish.

## 10. Release states

- Draft;
- Validating;
- Needs changes;
- Awaiting approval;
- Approved;
- Deploying;
- Live;
- Superseded;
- Rolled back;
- Retired.

## 11. Rollback

Rollback creates a new deployment event pointing to a previously approved release manifest. It does not mutate history.

The product must distinguish:

- rollback of new sessions;
- treatment of in-flight sessions;
- connector or security revocation that requires immediate termination;
- data migrations that cannot be reversed automatically.

## 12. Runtime observability

For each release show:

- executions started and completed;
- autonomous completion;
- human-review rate;
- policy outcomes;
- assurance and binding step-up rates;
- connector failures;
- resident abandonment by stage;
- case and communication outcomes;
- release errors;
- comparison with previous release.

Metrics must derive from persisted execution, case and audit data, not fixtures.

## 13. Change impact and maintenance

When an upstream artefact changes:

- identify affected releases;
- show whether the live release remains valid;
- create a candidate regeneration and test plan;
- prioritise mandatory security or statutory changes;
- preserve the current release until a governed replacement is published, except for explicit revocation.

## 14. Acceptance criteria

1. A release manifest pins every material service artefact.
2. Release validation covers policy, Canvas, access, assurance, experience and operations.
3. Generated scenarios include missing resource binding and cross-service behaviour.
4. Simulation runs the real procedure graph with safe connector doubles or sandboxes.
5. Publication cannot proceed with blocking failures.
6. XFlow and assurance evidence link to the release manifest.
7. Rollback preserves immutable history.
8. Live release metrics use persisted runtime data.
9. Policy, capability and access changes identify affected releases.
10. The Housing reference service can be validated, simulated, published and observed end to end.
