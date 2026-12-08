# 07. Testing, operations and enablement

A service is not ready because the happy path ran once. This module describes how consultants prove the service, prepare operators and leave an auditable route for recovery and improvement.

---

## 1. Test the service, not only the Canvas

A complete test covers:

- source and policy context;
- Resident Experience;
- identity and entitlement;
- procedure graph;
- connector calls;
- AI prompts and outputs;
- case creation and casework;
- human review;
- generated assets;
- delivery;
- XFlow evidence;
- operational recovery.

A node-level unit test cannot prove that a resident receives an appropriate outcome.

---

## 2. Test environments and data

### Use safe, representative data

Test data should include:

- ordinary records;
- boundary values;
- missing fields;
- sensitive fields that must be filtered;
- duplicate events;
- invalid external identifiers;
- expired assurance claims;
- conflicting policy facts;
- connector failures;
- long and short content;
- inaccessible or unshared document locations.

Do not use live resident data for convenience where a controlled test record is possible.

### Record the environment

For each test run, capture:

- application environment;
- procedure and Canvas version;
- policy pack and decision model;
- case-type version;
- Resident Experience contract version;
- connector environment and integration ID;
- runtime access policy version;
- model and prompt version;
- templates;
- test data identifiers.

---

## 3. Scenario suite

Every service should have a minimum scenario pack.

| Scenario | Purpose |
|---|---|
| Standard route | Prove the expected service outcome |
| No data / no match | Ensure absence is handled explicitly |
| Duplicate trigger | Prove idempotency and duplicate protection |
| Missing mandatory fact | Confirm safe stop or collection route |
| Boundary value | Test exact threshold behaviour |
| Emergency or safety route | Prove early prioritisation and ownership |
| Vulnerability | Confirm appropriate route and data exposure |
| Policy allow | Prove the normal governed route |
| Policy deny | Prove prohibited action cannot continue |
| Policy needs review | Prove conservative human-review route |
| Connector unavailable | Prove fallback and operational ownership |
| Connector permission error | Confirm clear failure and no false success |
| External partial failure | Prove case continuity and recovery |
| AI missing context | Confirm `MISSING_CONTEXT` stops hallucination |
| AI rejection | Prove Gatekeeper feedback and targeted rerun |
| Asset failure | Confirm optional degradation or blocking behaviour |
| Delivery failure | Confirm visible failure and follow-up route |
| Strong identity, wrong domain | Confirm no cross-service entitlement |
| Missing resource binding | Confirm targeted step-up requirement |
| Prohibited field | Confirm filtering or denial |
| Resident interruption | Confirm supported resume or documented limitation |
| Case schema change | Confirm stale mappings are blocked |
| Source/policy change | Confirm impact is identified before publication |

---

## 4. XFlow as the execution evidence

XFlow should answer:

- what started the execution;
- which procedure version ran;
- which nodes ran, skipped, waited or failed;
- what each node received;
- what it produced;
- which branch was taken;
- which policy model and sources were used;
- which external IDs were returned;
- which AI model and prompt ran;
- how many credits were consumed;
- whether an approval occurred;
- whether the execution resumed;
- which case was created or linked.

### Debug from the first divergence

When the final result is wrong:

1. compare the expected and actual path;
2. find the earliest node where they diverge;
3. inspect its persisted input snapshot;
4. inspect resolved tokens and prompt;
5. inspect the output and branch;
6. verify the upstream connection and connector result;
7. correct the source of the error rather than patching later wording.

---

## 5. Reading common failures

| Error or symptom | Likely cause | Corrective action |
|---|---|---|
| `MISSING_CONTEXT` | Token references an unconnected, failed or incorrectly named node | Connect the ancestor, fix the token or map a fallback |
| `MISSING_CONNECTOR_INPUT` | Required semantic input did not resolve | Map from trigger/upstream data or use a permitted literal |
| Connector not found | Integration absent at product/organisation scope | Connect it and confirm environment/ownership |
| Token decryption failed | Secret or encryption-key mismatch | Reconnect the integration; do not bypass the vault |
| Node says channel not implemented | Palette node has no STAR handler | Replace with a live capability or deliver the adapter |
| `fixture: true` | Public-sector fixture path ran | Do not treat the result as an external transaction |
| Policy route goes to non-allow | Deny, needs review, missing facts or policy error | Inspect policy evidence and route to real review |
| Gatekeeper never resumes | No approver or resume path | Configure queue, permissions and operational SLA |
| PowerPoint missing template | No template version selected | Upload/select a valid template and retest |
| Notion 404 | Parent page/database not shared with integration | Add the integration connection to the Notion parent |
| LinkedIn refuses to post | No completed Gatekeeper upstream | Add and complete approval |
| GOV.UK Notify skipped | Template or recipient did not resolve | Configure template and destination token |
| Execution completes despite expected action absent | Node may be dry-run passthrough or stub | Check node output and runtime matrix |
| Long Delay appears to complete immediately | Delay is not a durable long wait | Use a supported async/wait architecture |
| Loop does not send/update per item | Non-AI loop body is pass-through | Redesign or implement iterative external actions |
| Case creation blocks after schema change | Published case type no longer matches mappings | Refresh the node and remap fields |

---

## 6. Retry and recovery

### Retry from a step

Use step retry when:

- the failure is transient;
- earlier reads remain valid;
- the write is idempotent or safely repeatable;
- the procedure has been corrected without changing the meaning of earlier outputs.

Retry resets the selected node and downstream descendants while retaining earlier completed snapshots.

### Restart the full execution when

- source data changed materially;
- the trigger payload was wrong;
- policy or case version changed;
- earlier AI analysis must be regenerated;
- a non-idempotent external effect makes step retry unsafe.

### Manual recovery

Every production service needs a manual route for:

- connector outage;
- resident contact failure;
- payment created but link not delivered;
- case created but external job failed;
- approval timeout;
- asset generation failure;
- data mismatch;
- suspected inappropriate access.

Record manual recovery as case activity or incident evidence.

---

## 7. Release readiness

The service-release foundation can represent an immutable manifest containing:

- Canvas version and hash;
- policy pack and decision model;
- service requirement model;
- case type;
- Resident Experience contract;
- connector capability versions;
- runtime access policies;
- authentication methods;
- communication configuration;
- model and prompt provenance;
- readiness and test evidence.

It also models generated scenarios, test runs and results.

### Current implementation boundary

The release data model and deterministic validator exist, but complete population from every live table, automated scenario execution through the real STAR executor and a fully authoritative release UI remain follow-on work.

Until the full control plane is wired, maintain a manual release record containing the same information.

### Blocking conditions

Do not release where:

- the Canvas contains unsupported or stub nodes on a required route;
- a procedure invokes itself;
- policy is unpublished or conflicted;
- mandatory case fields cannot be acquired;
- Resident Experience and Canvas versions are inconsistent;
- resident-visible capability lacks an access design;
- required authentication method is unavailable;
- no real human-review route exists;
- a required communication is not configured;
- fixture-backed data is being represented as production;
- regression scenarios have not passed.

---

## 8. Deployment checklist

### Database

- migrations applied in timestamp order;
- RLS policies verified;
- SECURITY DEFINER functions reviewed;
- expected grants present;
- generated types refreshed where required.

### Edge Functions

- required functions deployed;
- JWT mode matches the security design;
- service-role-only functions validate their own bearer token;
- callback and resume functions deployed;
- environment variables and secrets present;
- logs accessible.

### Connectors

- production credentials separate from test;
- vendor scopes reviewed;
- webhook URLs registered;
- templates published;
- parent IDs and destinations validated;
- real smoke test passed;
- rate limits understood.

### Application

- procedure published intentionally;
- correct policy and case versions selected;
- Resident Experience published;
- approvers and teams enabled;
- support/runbook links available;
- monitoring and incident ownership agreed.

---

## 9. Operating the live service

### Daily or frequent checks

- failed and suspended executions;
- approvals waiting beyond SLA;
- case deadlines and unassigned tasks;
- connector auth errors;
- delivery failures;
- payment waits;
- unusual volume or branch distribution;
- repeated missing-context errors;
- safety or safeguarding exceptions.

### Weekly service review

- volume and channel mix;
- completion and failure rate;
- average time by route;
- human-review volume and outcome;
- repeated resident questions;
- no-match and missing-account rates;
- connector performance;
- case ageing;
- complaint and recontact evidence;
- policy or source changes;
- candidate automation improvements.

### Change control

A live service change should identify:

- reason;
- affected policy, facts, nodes, cases and channels;
- expected behaviour diff;
- regression scenarios;
- approvals;
- version and release date;
- rollback;
- operator communication.

Never overwrite a live Canvas to “quickly fix” behaviour without a versioned and testable change.

---

## 10. Consultant training programme

A practical training programme should use exercises rather than slide-only teaching.

### Session 1: Operating model and governance

**Duration:** 2 hours

- service hierarchy;
- sources of truth;
- policy packs;
- controls and decisions;
- cases and accountability;
- runtime status labels.

**Exercise:** classify a set of source documents and build a decision inventory.

### Session 2: Canvas fundamentals

**Duration:** 3 hours

- triggers and variables;
- data reads;
- deterministic branches;
- AI prompts;
- aggregation and formatting;
- XFlow.

**Exercise:** build a two-source report and inspect the full trace.

### Session 3: Advanced flow composition

**Duration:** 3 hours

- parallel data sources;
- Reporter;
- Loop constraints;
- Gatekeeper correction;
- PowerPoint/Notion assets;
- multi-channel delivery.

**Exercise:** build and approve an executive briefing.

### Session 4: Resident service design

**Duration:** 3 hours

- Resident Experience contract;
- minimum facts;
- policy checks;
- identity and resource binding;
- case creation;
- Notify/payment patterns.

**Exercise:** build a damp and mould intake with a safe exception route.

### Session 5: Assurance and operations

**Duration:** 3 hours

- scenario design;
- runtime truth qualification;
- failures and retries;
- deployment;
- casework and operational queues;
- change control.

**Exercise:** diagnose seeded failures and produce a release recommendation.

### Accreditation exercise

A practitioner should independently:

1. frame a service outcome;
2. produce a source, fact and capability plan;
3. build a procedure with at least two data sources;
4. use deterministic branching and one governed AI step;
5. create a case or supported system update;
6. include a human-review route;
7. generate or deliver a useful output;
8. test five exceptional scenarios;
9. explain the run through XFlow;
10. document runtime limitations and handover.

---

## 11. Handover pack

The consultant should leave:

- service charter;
- architecture and Canvas diagrams;
- source and policy register;
- control and decision register;
- fact/data plan;
- connector and environment matrix;
- case schema and status model;
- assurance and entitlement model;
- published procedure and Resident Experience versions;
- test scenarios and XFlow references;
- deployment record;
- operating runbook;
- incident and recovery process;
- training attendance/materials;
- known limitations;
- prioritised improvement backlog.

The service is not handed over until the receiving team can operate it without the original builder.

---

## 12. Keeping this manual accurate

Runtime truth changes as handlers are added. When a connector or node becomes live:

1. verify executor or orchestrator wiring;
2. verify deployment workflow;
3. run a real environment smoke test;
4. capture XFlow evidence;
5. update the runtime matrix;
6. update worked patterns;
7. identify any new secret, migration or operational dependency;
8. remove obsolete warnings only after proof.

The manual should be updated in the same pull request as a material runtime capability wherever practical.
