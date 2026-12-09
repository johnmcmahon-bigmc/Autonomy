# PRD 03: Resident Submission Data Contract

**Status:** Implementation-ready  
**Primary surfaces:** Resident Journey workspace, Procedure Canvas entry node, release assurance

## 1. Problem

The current product stores the facts collected by the resident runtime and passes them to Procedure execution, but a service designer cannot easily inspect the complete payload before publication.

The information is dispersed across fact definitions, interaction groups, assurance settings, evidence uploads, case mappings and permitted connector tools. The Canvas therefore gives no clear answer to “Which data from the resident experience is available here?”

This creates avoidable implementation and assurance risk:

- Procedure nodes may assume a value exists when it is optional or conditional;
- screen labels can be mistaken for stable data identifiers;
- retrieved and derived data can be confused with resident-provided answers;
- sensitive values can be exposed in summaries or logs;
- evidence may be referenced without a defined attachment contract;
- case creation and connector updates may use undocumented implicit mappings.

## 2. Outcome

Every draft and published Resident Experience exposes a business-readable and technically precise Submission Data Contract.

The contract describes the immutable snapshot made available to the linked Procedure after review and submission. It is visible from:

- a **Submission data** tab in the Resident Experience workspace;
- the Service Submission Canvas node;
- release readiness and technical details;
- the immutable invocation contract's authoring metadata.

## 3. Submission envelope

```ts
interface ServiceSubmissionEnvelope {
  schemaVersion: 1;
  submissionId: string;
  submittedAt: string;
  organizationId: string;
  serviceAreaId: string;
  serviceId: string;
  serviceReleaseId?: string;
  procedureId: string;
  procedureKey: string;
  contractId: string;
  contractVersion: number;
  citizenIdentifier: string;
  sessionId: string;
  taskId: string;
  channel: string;
  facts: Record<string, unknown>;
  evidence: SubmissionEvidenceReference[];
  assurance: SubmissionAssuranceSnapshot;
  provenance: Record<string, SubmissionValueProvenance>;
  review: {
    confirmedAt: string;
    editableFactKeys: string[];
  };
}
```

The Procedure executor may flatten `facts` into its existing trigger payload for compatibility, but the full envelope remains available under a stable reserved key such as `service_submission`.

## 4. Data rows

Every fact shown in the submission contract includes:

| Field | Purpose |
|---|---|
| Semantic key | Stable Procedure input key, for example `property.reference`. |
| Resident label | Plain-English description. |
| Value type | Text, enum, date, attachment reference and so on. |
| Acquisition | Ask, Retrieve, Confirm, Derive, Assurance, Evidence, Staff or Human Review. |
| Required state | Always required, conditional, optional or excluded. |
| Condition | Readable projection of `requiredWhen` and `offeredWhen`. |
| Source | Resident, assurance policy, connector capability, decision or staff process. |
| Available at submission | Yes, conditional, or no. |
| Resident-editable | Whether the review screen can change the value. |
| Sensitive treatment | Full, summary, redacted or hidden. |
| Procedure mappings | Case properties, connector inputs and decision uses. |
| Provenance | Source references and generation/review state. |

Staff-supplied and human-review facts may appear in the overall information plan but are marked **Not available at initial submission** unless populated earlier by a valid source.

## 5. Evidence contract

Evidence is not represented as an arbitrary string path. Each item uses a typed reference:

```ts
interface SubmissionEvidenceReference {
  factKey: string;
  attachmentId: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  uploadedAt?: string;
  checksum?: string;
  storageProvider?: string;
  classification?: string;
}
```

The submission data view shows accepted formats, maximum size, whether evidence is optional and the accessible alternative when the resident cannot upload it.

Procedure nodes receive attachment references rather than public URLs. Connector nodes resolve the reference through an authorised capability when they need to attach evidence to an external record.

## 6. Assurance and protected data

The contract distinguishes:

- facts supplied during assurance;
- the assurance level and scopes achieved;
- facts merely used to verify identity but not made generally available;
- facts safe to pass into the Procedure;
- facts that must remain redacted or hidden in resident and staff-facing summaries.

The submission view must not reveal secret values, credentials, full identity evidence or verification provider payloads. It shows the semantic fact and treatment, for example:

> Resident surname — captured during property match — available to Procedure — redacted in transcript.

## 7. Mapping view

The workspace contains two linked projections.

### 7.1 Business view

Answers:

- What will the Procedure know when it starts?
- Which values came from the resident?
- Which were retrieved or derived?
- Which values may not be present on every route?
- Which evidence is available?
- What can the resident change before submission?

### 7.2 Technical mapping view

Shows:

```text
Resident Experience output       Procedure input                 Used by
Selected property                property.reference              Create Autonomy Case
Problem description              hazard.description              Triage decision; MRI notes
Vulnerability answers            household.vulnerability         Priority decision
Photographs                      evidence.damp_mould_photos       MRI attachment update
Selected appointment             appointment.selected_slot       MRI booking
Contact channel                  contact.preferred_channel        GOV.UK Notify
Submission timestamp             submission.received_at           Case SLA start
```

Mappings may be inferred from semantic keys and existing case/connector mappings, but each required Procedure input must resolve to an explicit source before publication.

## 8. Procedure node integration

Selecting **View submission data** on the Service Submission node opens a read-only side panel containing:

- linked Service and releases;
- contract version and checksum;
- facts available at submission;
- conditional facts;
- evidence references;
- assurance snapshot;
- case and connector mappings;
- readiness gaps.

Downstream node configuration may select values from the submission contract using the existing ancestor-field mapper. The picker groups fields by:

- Resident answers;
- Retrieved information;
- Derived decisions;
- Evidence;
- Assurance and service metadata.

## 9. Readiness validation

Publication is blocked when:

- a required Procedure input has no submission, connector, derivation or staff source;
- two facts use the same semantic key with incompatible types;
- an evidence mapping points to a non-evidence fact;
- a value marked available at submission is staff-only or unresolved;
- a sensitive value lacks an echo and display policy;
- the Service Submission node references a different contract version;
- a case mapping uses a removed or rejected fact;
- a connector operation requires a field not present on every route and has no fallback.

Warnings are produced when:

- an optional fact has no downstream use;
- a value is collected but not mapped to any decision, case or connector action;
- a retrieved fact relies on an unverified capability;
- a conditional value may prevent a desired connector action on some routes.

## 10. Acceptance criteria

1. The Resident Experience workspace contains a Submission data tab.
2. Every fact is shown with semantic key, acquisition, availability, editability and downstream mappings.
3. Evidence appears as typed attachment references with accessible alternatives.
4. The view clearly separates resident answers, retrieved facts, derived facts and runtime metadata.
5. The Service Submission node opens the same contract projection.
6. Downstream node mapping controls can select submission values by semantic key.
7. The Procedure receives an immutable submission ID, contract version and provenance snapshot.
8. Sensitive values respect redacted or hidden policies in all projections.
9. Missing required mappings block publication with a specific message.
10. The contract checksum changes when facts, order-relevant contract content or mappings change.