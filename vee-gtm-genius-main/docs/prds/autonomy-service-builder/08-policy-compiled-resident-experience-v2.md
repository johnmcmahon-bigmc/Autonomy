# PRD 08: Policy-Compiled Resident Experience v2

**Status:** Proposed  
**Product area:** Procedures and Resident Experience  
**Primary users:** Service designer, content designer, policy owner  
**Primary outcome:** The approved Procedure Canvas, policy requirements, case configuration, permitted data capabilities and progressive assurance rules compile into a coherent minimum-sufficient resident journey.

## 1. Context

The existing Policy-Compiled Resident Experience and corrective Resident Journey Intelligence work established strong foundations:

- deterministic evidence planning;
- AI-assisted journey design;
- typed components;
- procedure and policy provenance;
- immutable contract publication;
- answer editing;
- case linkage;
- generated tests.

Version 2 changes the relationship between those inputs.

The approved Canvas becomes the authoritative operational basis. Runtime access and resource-binding policies become authoritative constraints on whether data can be retrieved, displayed or acted upon.

## 2. Product principle

> The resident journey should ask the minimum information needed to progress the approved procedure safely, after reusing what the runtime is permitted to know.

## 3. Compilation inputs

The compiler consumes exact draft or published versions of:

- procedure and Canvas;
- service-requirement model;
- policy pack, controls and decision model;
- semantic fact catalogue;
- case type;
- connector capability manifests;
- effective runtime access policies;
- authentication and proof-method catalogue;
- current Resident Experience contract and locked edits;
- channel capabilities;
- organisational content and accessibility rules.

## 4. Compilation stages

### 4.1 Procedure dependency analysis

Extract:

- decisions and their required facts;
- connector inputs and outputs;
- system actions;
- case requirements;
- communications;
- human-review routes;
- completion conditions;
- cross-procedure hand-offs.

### 4.2 Minimum-sufficient information plan

For each material decision or action, determine the smallest unresolved fact set required to reach the next valid route.

Do not union every fact or case property into one questionnaire.

### 4.3 Acquisition planning

Assign each fact one of:

- assurance capture;
- retrieve;
- confirm;
- derive;
- ask;
- staff supplied;
- human review;
- workflow generated;
- not required.

### 4.4 Runtime access reconciliation

For each retrieve, confirm or write action:

- resolve resident-runtime availability;
- resolve field exposure;
- identify minimum assurance and resource binding;
- identify accepted methods;
- choose fallback;
- exclude prohibited fields.

### 4.5 Journey design

AI designs:

- plain-English wording;
- stage grouping;
- interaction components;
- branch presentation;
- contextual explanations;
- review content;
- completion content.

AI is constrained to the deterministic evidence and capability plan.

### 4.6 Deterministic validation

Validate:

- every interaction has a valid purpose;
- every policy decision can receive required facts;
- every connector action is permitted;
- every step-up references a supported method;
- no prohibited field is displayed;
- safety routes occur early enough;
- case mappings are valid;
- completion wording reflects actual behaviour;
- locked user content is preserved.

## 5. Information-plan contract

Each item includes:

```ts
interface ResidentInformationPlanItem {
  key: string;
  label: string;
  purpose: string[];
  decisionUses: string[];
  acquisition: 'assurance' | 'retrieve' | 'confirm' | 'derive' | 'ask' | 'staff' | 'human_review' | 'workflow';
  capabilityId?: string;
  accessPolicyId?: string;
  requiredClaims?: string[];
  acceptedMethods?: string[];
  fallback?: string;
  residentVisible: boolean;
  component?: ResidentComponentContract;
  caseMappings: CaseMapping[];
  provenanceRefs: string[];
  reviewState: string;
  lockScope?: string;
}
```

## 6. Dynamic assurance behaviour

The contract should not hard-code an unconditional authentication form at the start.

Instead it declares protected capability requirements and supported step-up interactions.

At runtime:

- if claims are already satisfied, continue without asking;
- if identity is sufficient but a resource binding is missing, ask only for the binding;
- if the capability is no longer permitted, use the release-approved fallback;
- if a lower-data route can continue, avoid blocking the entire service.

## 7. Resident journey ordering

Default priority:

1. immediate safety and safeguarding;
2. context sufficient to route safely;
3. minimum assurance for the next protected action;
4. routing decisions;
5. fulfilment and case facts;
6. optional evidence;
7. communication and accessibility preferences;
8. review and submission;
9. completion and next steps.

A procedure may deliberately choose another order where the policy and service design support it.

## 8. Canvas relationship

The Resident Experience editor shows how the approved Canvas projects into interactions.

For every journey stage, the user can see:

- upstream Canvas node or decision;
- facts needed;
- information already retrieved or derived;
- potential assurance step-up;
- case and communication consequence;
- provenance.

The editor may change wording, component treatment, optionality where permitted and presentation order within safe constraints. It cannot invent a system action or bypass a policy check.

## 9. Locked content and regeneration

- accepted wording may be locked;
- locked presentation content survives recompilation;
- upstream policy or Canvas changes create an impact diff;
- a lock that conflicts with new legal or security requirements becomes a publication blocker;
- live contracts remain immutable.

## 10. Channel projection

The same information plan supports:

- responsive web conversation;
- SMS;
- WhatsApp;
- assisted-service view;
- case portal;
- proactive notification.

Channel-specific rendering may split grouped interactions or alter wording length, but cannot change the underlying purpose, access requirements or facts.

## 11. Resident components

Required component registry:

- yes/no;
- single select;
- multi-select;
- short text;
- long text;
- number;
- currency;
- date and date-time;
- email and telephone;
- postcode and address lookup;
- grouped form;
- photograph and document upload;
- consent or declaration;
- appointment selection;
- payment;
- secure authentication or resource binding;
- human hand-off.

## 12. Preview and testing

Preview modes:

- standard resident;
- vulnerable resident;
- anonymous report;
- authenticated resident;
- missing resource binding;
- connector unavailable;
- human review required;
- mobile web;
- SMS or WhatsApp where configured.

The preview must use the same typed contract normaliser as runtime.

## 13. Publication

Publishing creates a new immutable Resident Experience contract pinned to:

- Canvas version;
- policy and decision versions;
- case type;
- capability versions;
- access-policy versions;
- authentication-method catalogue;
- prompt and model provenance;
- generated test results.

## 14. Acceptance criteria

1. Resident Experience compilation begins from the approved Canvas.
2. Case properties do not automatically become questions.
3. Connector and access policies determine retrieve, confirm, ask or withhold behaviour.
4. Strong identity does not remove a required resource binding.
5. Step-up occurs dynamically only when a protected capability is reached.
6. Prohibited fields never reach the resident runtime.
7. Locked content survives safe regeneration.
8. Every question and interaction shows purpose and provenance.
9. The same contract supports web conversation and at least one messaging channel.
10. Damp and Mould can be generated as a coherent safety-first journey without asking technical or staff-only fields.
