# PRD 06: Connector Capability and Runtime Data Access Control Plane

**Status:** Proposed  
**Product area:** Connectors and Settings  
**Primary users:** System administrator, data owner, security owner, service designer  
**Primary outcome:** Installing a connector no longer implies that every service, runtime or resident journey can use every operation or expose every field.

## 1. Problem

Connector configuration currently focuses mainly on establishing a connection and exposing operations to the Procedure Canvas. Public-service delivery requires a stricter distinction between:

- what the physical connector supports;
- what the organisation has licensed and configured;
- what a particular service may use;
- what a procedure runtime may execute;
- what a resident experience may retrieve, confirm or display;
- what a staff interface may access;
- which fields must never be exposed.

A service designer should choose from permitted capabilities. They should not grant access by adding a node.

## 2. Product principle

> The Canvas expresses intent to use a capability. The Runtime Access Control Plane determines whether that capability is permitted for this actor, service, purpose and assurance state.

## 3. Core concepts

### 3.1 Connector connection

The organisation-level technical connection, including environment, endpoint and encrypted credentials.

### 3.2 Capability manifest

A versioned logical contract implemented by a connector adapter.

### 3.3 Dataset

A logical grouping of data, such as property, tenancy, rent account, benefits claim, repair, case or payment.

### 3.4 Runtime scope

- resident experience;
- procedure execution;
- staff interface;
- background automation;
- reporting and analytics.

### 3.5 Access profile

A versioned set of permissions and assurance requirements applied at organisation, service-area, dataset, capability, field or action level.

## 4. Capability manifest

Each capability version must include:

```ts
interface ConnectorCapabilityManifest {
  id: string;
  connectorKey: string;
  capabilityKey: string;
  version: number;
  label: string;
  description: string;
  datasetKey: string;
  operation: 'read' | 'write' | 'invoke';
  canonicalInputs: CapabilityField[];
  canonicalOutputs: CapabilityField[];
  supportedRuntimeScopes: RuntimeScope[];
  defaultExposure: 'internal' | 'confirm_only' | 'resident_visible' | 'never_expose';
  status: 'available' | 'preview' | 'disabled' | 'retired';
  adapterOperation: string;
  provenance: Record<string, unknown>;
}
```

Field metadata includes:

- semantic key;
- label;
- type;
- data classification;
- sensitivity;
- purpose;
- default exposure;
- write semantics;
- redaction support.

## 5. Access policy hierarchy

Policies inherit from broad to specific:

```text
Organisation default
        ↓
Service area
        ↓
Connector dataset
        ↓
Capability
        ↓
Field or action
        ↓
Procedure-specific strengthening
```

A more specific rule may strengthen a requirement. It cannot weaken a centrally governed minimum unless an explicitly authorised policy exception mechanism is introduced later.

## 6. Access policy contract

```ts
interface RuntimeCapabilityAccessPolicy {
  id: string;
  version: number;
  organisationId: string;
  serviceAreaId?: string;
  connectorKey?: string;
  datasetKey?: string;
  capabilityKey?: string;
  runtimeScopes: RuntimeScope[];
  effect: 'allow' | 'deny' | 'allow_filtered' | 'human_only';
  minimumIdentityAssurance?: string;
  requiredRelationships?: string[];
  requiredResourceBindings?: ResourceBindingRequirement[];
  acceptedProofMethods?: string[];
  permittedOutputFields?: string[];
  prohibitedOutputFields?: string[];
  permittedInputFields?: string[];
  fallback: 'ask' | 'step_up' | 'human_review' | 'deny';
  purpose?: string;
  ownerRole: string;
  status: 'draft' | 'published' | 'superseded';
}
```

## 7. Example Housing profile

| Capability | Procedure runtime | Resident runtime | Minimum requirement | Resident exposure |
|---|---:|---:|---|---|
| `property.lookup` | Yes | Yes | Address context | Matched address only |
| `tenancy.retrieve` | Yes | Limited | Housing relationship | Limited tenancy summary |
| `rent_account.read_balance` | Yes | Yes | Verified rent account binding | Balance and due date |
| `rent_account.read_transactions` | Yes | Yes | Rent account binding plus verified contact | Approved transactions only |
| `repair.create` | Yes | Through procedure | Property context | Reference and next steps |
| `case.internal_notes.read` | Yes | No | Staff permission | Never exposed |
| `tenancy.update` | Restricted | No | Authorised staff role | Never exposed |

## 8. Administrative experience

### 8.1 Connector detail

Add sections:

- Connection;
- Capabilities;
- Runtime access;
- Data exposure;
- Audit.

### 8.2 Capability list

For each capability show:

- dataset;
- operation;
- adapter status;
- procedure availability;
- resident availability;
- minimum assurance;
- field exposure;
- services using it.

### 8.3 Access policy editor

The administrator can:

- allow or deny runtime scopes;
- set minimum identity assurance;
- require service relationships and resource bindings;
- choose accepted proof methods;
- select resident-visible fields;
- define fallback behaviour;
- publish a new policy version;
- preview affected procedures and releases.

### 8.4 Service-area Runtime access view

A service administrator can see the effective inherited profile and strengthen local requirements. Centrally denied capabilities remain read-only.

## 9. Runtime gateway

Every connector execution request must pass through a common gateway or evaluator.

Inputs:

- organisation;
- service area;
- procedure and release;
- actor and runtime scope;
- requested capability version;
- requested input and output fields;
- recorded purpose;
- current session assurance claims;
- service relationships and resource bindings.

Outputs:

- `allow`;
- `allow_filtered`;
- `step_up`;
- `human_review`;
- `deny`.

The gateway returns:

- permitted fields;
- missing requirements;
- accepted methods;
- fallback;
- policy version and rationale.

## 10. Enforcement requirements

- Connector adapters must receive only authorised requests.
- Filtering must happen server-side before data reaches a resident runtime.
- Procedure authors cannot expose a prohibited field through a mapping.
- A revoked capability blocks new executions and release publication.
- Existing in-flight execution behaviour follows the organisation's security revocation policy.
- Every evaluation is auditable.
- Default behaviour is deny when no valid policy can be resolved for a sensitive resident-facing capability.

## 11. Canvas integration

A Data Source or System Update node shows:

- effective runtime scopes;
- minimum access requirement;
- mapped inputs and outputs;
- prohibited outputs;
- fallback route;
- access-policy version.

The designer may choose from allowed capabilities and may strengthen local assurance. They cannot grant access.

## 12. Resident Experience integration

The compiler uses the effective access profile to decide whether a fact can be:

- retrieved silently;
- retrieved and confirmed;
- requested after step-up;
- asked directly;
- assigned to staff;
- withheld entirely.

## 13. Change impact

Publishing an access-policy change identifies:

- affected Canvas nodes;
- affected Resident Experience items;
- releases using the capability;
- sessions that may require revocation;
- newly missing fallbacks;
- fields that must be removed or redacted.

## 14. Audit and reporting

Audit events include:

- policy version;
- requested capability and fields;
- runtime scope;
- result;
- missing requirements;
- fields filtered;
- actor or session;
- procedure release;
- time and correlation ID.

## 15. Acceptance criteria

1. Connector connections and runtime permissions are separate concepts.
2. Every executable connector operation has a versioned capability manifest.
3. Administrators can define resident, procedure, staff and background scopes separately.
4. Field-level exposure is enforced server-side.
5. Canvas authors cannot enable a denied capability.
6. Resident Experience compilation uses the effective access policy.
7. A rent-balance capability can require a rent-account binding even when person identity is already strong.
8. Access-policy changes produce impact analysis.
9. Every runtime access decision is auditable.
10. The MRI Housing connector can expose different profiles for property, tenancy, rent, repairs and internal notes.
