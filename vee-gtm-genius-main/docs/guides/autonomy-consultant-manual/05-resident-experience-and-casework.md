# 05. Resident Experience and casework

A resident-facing service is not simply a form in front of a Canvas. It is a coordinated runtime involving intent, progressive fact capture, assurance, procedure execution, durable casework and communication.

---

## 1. The end-to-end resident model

```text
Resident request
→ intent and procedure selection
→ collect the minimum unresolved facts
→ establish assurance only when needed
→ invoke the governed procedure
→ retrieve, decide and act on the Canvas
→ create or update a durable case
→ communicate confirmation and next steps
→ allow staff and later executions to continue the obligation
```

The resident should not need to understand the organisation chart, system landscape or Canvas node names.

---

## 2. Resident Experience contract

A procedure's Resident Experience contract can define:

- resident-facing label and description;
- intent and exclusion examples;
- discoverability and featured status;
- required facts and ordering;
- conditional requirements;
- field type and UI action;
- optional/skippable evidence;
- validation;
- ask, retrieve, confirm, derive, staff and human-review acquisition modes;
- assurance requirement;
- target decisions;
- permitted tools;
- human-review conditions;
- case behaviour;
- review-before-submit presentation;
- completion content.

A published contract is versioned. New sessions should use the published version rather than a mutable draft.

---

## 3. Compile rather than recreate

Autonomy can combine:

- the procedure and Canvas;
- policy context and target decisions;
- accepted controls;
- policy-analysis resident facts;
- case-type properties;
- connector inputs and outputs;
- existing contract and review decisions.

For each fact, the compiler can propose:

| Decision | Meaning |
|---|---|
| Ask | Collect from resident |
| Retrieve | Obtain from a connected system |
| Confirm | Show or describe retrieved data for confirmation |
| Derive | Produce from other information |
| Staff | Do not ask the resident; assign operationally |
| Human review | Pause for accountable judgement |

Connector inputs become required facts. Connector outputs can become retrieved or confirmed facts. Case-type properties become mapping requirements. Policy controls establish which facts support decisions.

The service designer reviews and edits the compiled experience. They do not manually retype the policy model as a questionnaire.

---

## 4. Design the journey around information availability

A useful sequence is:

1. safety and emergency questions;
2. enough context to locate the relevant property, account, claim or case;
3. proportionate assurance where the next action requires it;
4. retrieval of authoritative data;
5. confirmation only where appropriate;
6. questions for the remaining unresolved facts;
7. optional evidence and contact preferences;
8. review before submission;
9. clear completion, reference and next steps.

### Example: report damp and mould

A new report may need:

- address or UPRN;
- immediate-danger questions;
- rooms and hazard description;
- household vulnerability context;
- contact preference;
- optional photographs;
- a confirmation summary.

It may not need strong identity at the beginning because the immediate service outcome is to accept a property-related hazard report.

### Example: view rent balance

The service may need:

- sufficient identity assurance;
- verified Housing relationship;
- exact rent-account binding;
- a field exposure policy that permits balance but excludes internal recovery notes.

The resident should only be asked for the assurance that is missing from the current session.

---

## 5. Current conversation-runtime boundary

The current architecture divides responsibility between the pre-invocation orchestrator and the STAR executor.

| Conversation node | Current behaviour |
|---|---|
| Conversation Trigger | Live. Captured fields are passed into the operational procedure trigger. |
| Intent Router | The real intent decision occurs in the procedure orchestrator before STAR execution. The Canvas node is a trace marker. |
| Capture / Clarify | The real progressive capture occurs before invocation. The Canvas node is a trace marker. |
| Procedure Invocation | For the current procedure, the Canvas node records that invocation already occurred. It does not start a child procedure from within STAR. |
| Conversation Handback | Stub. It records the conceptual step but does not send a new question and wait for the resident. |
| Conversation Escalation | Stub. It does not transfer live responsibility to a human team. |
| Conversation Response | Do not assume a general runtime handler unless the specific path has been verified. Use working Delivery channels for operational communication. |

### Design consequence

Do not place a Conversation Handback node in a live procedure and describe it as “the resident will be asked to upload a photo later”. Today, use one of these alternatives:

- collect the evidence before invocation in the Resident Experience;
- create a case task for staff follow-up;
- send a working channel message with a controlled manual process;
- design and build the durable handback/resume integration before launch.

---

## 6. Progressive assurance in the experience

The experience should not force every resident through the strongest login at the start.

### Session example

```text
Start anonymously
→ provide address
→ report hazard
→ no further verification required

Later request: “Show my repair status”
→ property relationship required
→ verify registered contact
→ retrieve permitted repair fields

Later request: “Show my rent balance”
→ identity can be reused
→ rent-account binding is missing
→ ask for the rent account reference
→ verify binding
→ retrieve permitted balance fields
```

### Claim categories

- identity;
- verified contact;
- service relationship;
- resource binding;
- action confirmation.

### Expiry and revocation

Claims can expire or be revoked. A procedure must not assume a claim remains valid indefinitely because it appears in an earlier transcript.

### Field filtering

A capability may be allowed while some output fields remain prohibited. The correct runtime result is “allow with filtering”, not all-or-nothing access.

---

## 7. Current access-enforcement boundary

The `runtime-capability-authorize` function is a server-side trust boundary. It can:

- derive organisation and service area from a conversation session;
- resolve the most specific published access policy;
- evaluate runtime scope;
- evaluate identity assurance;
- evaluate service relationships;
- evaluate resource bindings;
- return missing requirements and accepted proof methods;
- filter requested output fields;
- deny by default;
- write access-decision audit evidence.

It requires an internal service-role bearer token and is not intended for direct resident-client use.

At this baseline, the function is **not automatically invoked before every STAR connector read/write**. A consultant designing sensitive resident access must record this as a release dependency and use compensating configuration until the executor and experience runtime are fully wired to it.

---

## 8. Casework is the continuity layer

A conversation may last minutes. A repair, claim, investigation or safeguarding obligation may last days or months. The case provides continuity.

### A case can hold

- type and version;
- status and priority;
- typed properties;
- party and location;
- ownership;
- notes and events;
- tasks;
- deadlines;
- evidence;
- related cases;
- linked procedure executions.

### Use a case when

- work continues after the procedure;
- a statutory or service deadline exists;
- several teams contribute;
- a resident may return for status;
- evidence needs to accumulate;
- human review is required;
- the service may reopen;
- audit and reporting are important.

### A case is not always needed when

- the service only returns public information;
- the interaction is genuinely completed immediately;
- no continuing obligation, personal record or follow-up exists.

---

## 9. Creating a case from the Canvas

Use the Autonomy System Update and select CreateCase.

### Configure

- service area;
- published case type and version;
- title mapping;
- summary mapping;
- priority mapping;
- initial status;
- party and location mappings;
- reference mapping;
- source channel;
- typed property mappings;
- dry-run during build.

### Recommended title

A title should help an operator understand the case without exposing unnecessary sensitive information.

> Damp and mould report at 14 Example Street

### Recommended summary

Use a concise operational summary produced from validated facts, not an unbounded transcript dump.

### Execution link

The created case should retain the procedure execution reference. Staff can then inspect XFlow to see exactly how the case was created.

---

## 10. Human work

There are two main patterns.

### Gatekeeper in the procedure

Use when the automated flow must pause before continuing. The decision belongs to this execution.

Examples:

- approve a public report;
- review an ambiguous policy result;
- confirm a sensitive update;
- review early-rollout AI output.

### Case task

Use when work should enter an operational queue and may continue independently of the current execution.

Examples:

- surveyor assessment;
- verify evidence;
- contact resident;
- arrange temporary accommodation;
- investigate safeguarding concern;
- resolve a connector exception.

A mature service often uses both: Gatekeeper to control an immediate action and a case task for continuing work.

---

## 11. Cross-procedure and cross-service continuity

The data model now supports:

- parent and child execution links;
- pinned invocation contracts;
- context-transfer contracts;
- transferred fact references;
- transferred assurance-claim references;
- return behaviour;
- append-only transfer evidence;
- durable wait states.

The deterministic context-transfer planner is designed to:

- transfer only allowlisted facts;
- exclude secret or restricted values;
- reuse person identity where accepted;
- keep service relationships scoped;
- transfer resource bindings only when the child explicitly accepts the exact type/key;
- reject expired or revoked claims;
- identify facts that need revalidation.

### Current implementation boundary

The current STAR Procedure Invocation node is still a trace marker. It does not yet create and run the real child execution using these contracts. Treat cross-service orchestration as a strong foundation awaiting final runtime wiring.

### Design principle that applies now

Even before full wiring, design context transfer as minimal and explicit. Benefits identity may carry into Housing; a Benefits claim binding must not.

---

## 12. Completion content

A good resident completion includes:

- clear confirmation of what was submitted or completed;
- case, job or payment reference where appropriate;
- what will happen next;
- expected timing only where supported by policy and procedure;
- how the resident will be contacted;
- what to do if circumstances worsen;
- accessibility and alternative-contact information;
- a route to status or human support.

Do not promise a timescale simply because it sounds reassuring. The procedure and operational system must be capable of delivering it.

---

## 13. Resident-service test scenarios

Every resident-facing service should test:

1. standard eligible route;
2. immediate danger or emergency;
3. vulnerable household;
4. no matching property/account;
5. low identity assurance;
6. strong identity but missing service relationship;
7. strong identity but missing resource binding;
8. prohibited output field;
9. connector unavailable;
10. resident provides incomplete information;
11. policy requires human review;
12. case creation fails;
13. communication fails;
14. resident abandons before submission;
15. resident returns later for status;
16. source/policy changes after publication;
17. accessibility and assisted-service route.

Where a scenario depends on a stub or unwired feature, mark it as blocked rather than recording a false pass.

---

## 14. Consultant checklist

- [ ] The Resident Experience asks only for facts with a purpose.
- [ ] Safety questions appear before routine administration.
- [ ] Connector-retrievable facts are not unnecessarily re-asked.
- [ ] Retrieved sensitive values are confirmed or hidden appropriately.
- [ ] Identity, relationship and resource binding are separate.
- [ ] Access-policy enforcement dependencies are explicit.
- [ ] The procedure trigger receives every required captured fact.
- [ ] Stub conversation nodes are not relied upon.
- [ ] A durable case exists for continuing obligations.
- [ ] Case properties are typed and mapped.
- [ ] Human review has a real owner and queue.
- [ ] Completion wording matches executable behaviour.
- [ ] Normal, exceptional and assurance scenarios have XFlow evidence.
