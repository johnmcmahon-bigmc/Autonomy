# PRD 09: Cross-Service Runtime and Procedure Orchestration

**Status:** Proposed  
**Product area:** Resident runtime, procedure runtime and XFlow  
**Primary users:** Resident, caseworker, service designer  
**Primary outcome:** A resident can move safely between services and procedures while valid identity assurance is reused and resource-specific entitlement remains scoped.

## 1. Problem

Real public-service journeys do not remain within one procedure. A resident may:

- begin with a general enquiry;
- report a housing hazard;
- check an existing repair;
- ask about rent;
- move to benefits information;
- need a staff hand-off;
- return later with additional evidence.

The current architecture has persisted procedures, Resident Experience contracts, procedure invocation and an execution engine, but the end-to-end conversational round-trip must support safe procedure transitions, suspension, resume and scoped context.

## 2. Product principle

> Context may be reused when it remains valid and authorised. Entitlement to one service record must never be inferred from access to another.

## 3. Runtime contexts

### 3.1 Conversation context

Contains:

- conversation and channel;
- active resident session;
- active and historical procedures;
- resident-visible transcript;
- current task;
- locale and accessibility preferences.

### 3.2 Assurance context

Contains scoped identity, contact, relationship and resource-binding claims.

### 3.3 Procedure execution context

Contains:

- procedure and release version;
- Canvas snapshot;
- current node;
- facts and derived values;
- policy decisions;
- connector outputs;
- case links;
- waiting state;
- execution audit.

### 3.4 Case context

Contains durable operational records and human-review tasks. A conversation can link to more than one case, but every link is explicit.

## 4. Procedure invocation

**Start another procedure** must:

- reference a persisted procedure;
- use a pinned contract or explicit latest-published mode;
- carry only permitted facts and assurance claims;
- create a child or linked execution;
- preserve parent execution context;
- define return, completion or hand-off behaviour;
- exclude self-invocation unless a future loop contract explicitly supports it.

## 5. Context-transfer contract

The invoking node declares:

- semantic facts to carry;
- case and conversation links;
- identity claims that may be reused;
- service relationships and resource bindings that remain in scope;
- facts that must be revalidated;
- completion result expected;
- fallback if the procedure is unavailable.

Default behaviour is minimum transfer, not full execution-state copying.

## 6. Safe cross-service example

### Current state

- identity: strongly verified;
- benefits relationship: verified;
- benefits claim bound;
- no housing relationship;
- no rent account bound.

### Resident request

View rent balance.

### Runtime behaviour

1. Intent resolves to a Housing rent procedure.
2. Existing person identity is reused.
3. Benefits claim binding is not transferred as Housing entitlement.
4. The Housing procedure requires rent-account binding.
5. Runtime presents an accepted housing proof method.
6. On success, a scoped rent-account binding is added.
7. Rent capability executes with field filtering.
8. The conversation returns the approved resident-visible balance.

## 7. Ask resident round-trip

A real **Ask resident** action must:

- create a waiting task with a typed interaction contract;
- send or present the question on configured channels;
- suspend the procedure execution;
- accept a response or evidence item;
- validate and store the answer under a semantic fact;
- resume the same execution and release version;
- expire or escalate according to configured SLA;
- record the complete audit trail.

It must not simply record a marker and complete the node.

## 8. Reply to resident

A real reply action must:

- use approved resident content or grounded generation;
- respect channel, consent and communication preferences;
- avoid exposing prohibited fields;
- link the message to procedure, case and policy provenance;
- record delivery status;
- provide a fallback when delivery fails.

## 9. Escalate to a person

A real escalation must:

- create a durable human-review or service task;
- identify destination role or team;
- include permitted context and evidence;
- define SLA and priority;
- communicate appropriate next steps to the resident;
- suspend, continue or end automation according to configuration;
- resume after a recorded human decision where applicable.

## 10. Pause and resume

Supported waiting states:

- resident answer;
- evidence upload;
- authentication or resource binding;
- human review;
- connector callback;
- payment completion;
- appointment response;
- scheduled time or deadline.

Every waiting state includes:

- owner;
- expiry;
- reminder behaviour;
- failure route;
- resumable execution token;
- release version pin.

## 11. Active procedure and navigation

The runtime must maintain:

- one active resident interaction task;
- one or more waiting procedures;
- explicit procedure history;
- clear next action;
- ability to return to a previous task without restarting the service.

The welcome state must not reappear while an active task exists.

## 12. Fact and claim reuse

### Reuse when

- semantic key and meaning match;
- value remains current enough;
- source is sufficiently authoritative;
- access policy permits reuse;
- service purpose is compatible;
- the new procedure accepts the claim issuer and strength.

### Revalidate when

- risk is higher;
- value may have changed;
- the binding is service-specific;
- the action is consequential;
- the claim is expired or revoked;
- the new policy requires confirmation.

### Never reuse

- service-specific account binding as entitlement to another service;
- prohibited or purpose-limited data;
- internal staff-only notes;
- a resource binding for a different person or represented party.

## 13. XFlow

XFlow must show:

- parent and child procedure executions;
- context-transfer events;
- assurance and binding steps without exposing secret proof values;
- wait and resume events;
- human hand-offs;
- cross-service transitions;
- cases and messages created;
- pinned release versions.

## 14. Error handling

- unavailable target procedure: use configured fallback;
- target contract retired: reject latest-published invocation and use pinned version only where still permitted;
- claim transfer denied: request step-up rather than copying;
- answer timeout: remind, escalate or close according to procedure;
- child procedure failure: return a structured failure to parent;
- duplicate invocation: use idempotency keys.

## 15. Acceptance criteria

1. A procedure can start another persisted procedure without invoking itself.
2. Context transfer is explicit and minimal.
3. Identity may be reused while service-specific bindings remain scoped.
4. Ask resident suspends and resumes a real execution.
5. Escalation creates a durable owned task.
6. Replies respect channel and field-exposure policy.
7. Active tasks survive polling, refresh and channel callbacks.
8. XFlow displays parent-child procedure relationships.
9. Cross-service transitions are audited with policy and release versions.
10. Benefits-to-rent-balance testing proves identity reuse and rent-account step-up.
