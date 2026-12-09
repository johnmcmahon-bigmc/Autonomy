# PRD 02: Service Submission Entry Node

**Status:** Implementation-ready  
**Primary surface:** Procedure Canvas  
**Node type:** `serviceSubmissionNode`

## 1. Problem

A Procedure linked to a resident-facing Service currently appears to start with a generic trigger such as “Citizen web form submitted”. Selecting that node can expose a generic trigger configuration modal containing unrelated trigger types and non-public-service variables.

This is conceptually wrong. The resident experience is not a configurable Canvas trigger. It is a separately governed runtime that invokes the Procedure after the resident reviews and submits an immutable contract.

The Canvas must convey that boundary without implying that the designer can replace it with a schedule, webhook or generic system event.

## 2. Outcome

Every Procedure whose authoring profile is Service-linked and whose trigger configuration includes `invokedBy: service` or `invokedBy: either` begins with exactly one system-managed Service Submission entry node.

The node answers:

- which Service calls this Procedure;
- when it is called;
- which Service and contract releases are pinned;
- how many facts and evidence items are available;
- whether the submission mapping is ready;
- what the first executable node is.

It is a visual and contractual entry marker, not an executable business action.

## 3. Node semantics

### 3.1 Data shape

```ts
interface ServiceSubmissionNodeData {
  kind: 'service_submission';
  systemManaged: true;
  serviceId: string;
  serviceName: string;
  serviceReleaseId?: string;
  serviceReleaseVersion?: number;
  procedureId: string;
  procedureKey: string;
  procedureContractId?: string;
  procedureContractVersion?: number;
  invocationMode: 'service' | 'either';
  factCount: number;
  evidenceCount: number;
  assuranceLevel: string;
  mappingStatus: 'ready' | 'incomplete' | 'unpublished';
  submissionSchemaChecksum?: string;
}
```

### 3.2 Runtime behaviour

The node is a pass-through entry marker. It does not create a second trigger or execute a network request.

The resident runtime remains responsible for:

1. collecting facts and evidence;
2. obtaining required assurance;
3. presenting review;
4. creating the immutable Service submission snapshot;
5. invoking the pinned Procedure contract.

The Procedure executor begins with the first executable node after the Service Submission node.

### 3.3 Case creation

The Service Submission node must not create an Autonomy case. Case creation belongs to an explicit executable Canvas node, normally the first node after submission.

The recommended default sequence is:

```text
Service Submission
  → Create Autonomy Case
  → Read or update connected systems
  → Make decisions or invoke bounded Outcome Agents
  → Send communications
  → End
```

The Create Autonomy Case node uses the submission ID or deterministic submission checksum as its idempotency key. This prevents duplicate cases if Procedure invocation is retried.

## 4. UX requirements

### 4.1 Node appearance

The node uses the existing public-service Canvas language and clearly differs from ordinary trigger nodes.

Header:

> SERVICE SUBMISSION

Primary label:

> When Damp & Mould Report v2 is submitted

Secondary content:

- Service release 3;
- Resident contract version 4;
- 12 facts and 3 evidence items available;
- Mapping ready, incomplete or unpublished.

Actions:

- **View submission data**;
- **Open Service**;
- **View pinned releases**.

The node does not show Configure Trigger.

### 4.2 System-managed constraints

The node cannot be:

- deleted;
- cloned;
- duplicated;
- changed to a different trigger type;
- moved after an executable node;
- connected to more than one upstream edge;
- disconnected from all downstream execution paths while the Procedure remains Service-invoked.

The designer may move it spatially only where this does not obscure the start of the Canvas. Auto-layout always returns it to the first column.

### 4.3 First executable node

The node's side panel displays:

> First action after submission: Create Autonomy Case

If no downstream executable node exists, readiness is blocked with:

> This Procedure receives the Service submission but has no first operational action.

If the first executable node is not case creation, the product does not force case creation, but explains the resulting case behaviour.

## 5. Automatic insertion and migration

### 5.1 New Procedures

When a Procedure is created or updated with:

```json
{
  "relationship": "service_linked",
  "triggerType": "invoked",
  "triggerConfig": { "invokedBy": "service" }
}
```

Canvas initialization inserts `serviceSubmissionNode` as the first node. It uses the linked Service and latest compatible draft or published invocation contract to populate its metadata.

### 5.2 Existing Procedures

A migration or normalization pass converts a leading generic trigger node to `serviceSubmissionNode` when all are true:

- the Procedure is Service-linked;
- invocation mode includes Service submission;
- the leading trigger node represents a citizen form, Service call or otherwise has no independent schedule/webhook/system-event semantics.

The original node ID is retained where possible so downstream edges remain stable.

Genuine scheduled, manual, webhook and system-event Procedures are not changed.

### 5.3 Canvas load normalization

Even where legacy stored Canvas data has not yet been migrated, the client normalizer projects the correct Service Submission node at load time. Saving persists the normalized form.

## 6. Serialization

`flowToStar` and execution serialization must treat `serviceSubmissionNode` separately from `triggerNode`.

- It does not overwrite `star.trigger_type` with webhook or event defaults.
- It persists a neutral invocation representation or preserves the Procedure authoring profile as the authoritative trigger source.
- It is retained in `canvas_data` for visual fidelity and release evidence.
- The executor treats it as pass-through or excludes it from executable node dispatch.

## 7. Readiness rules

Publication is blocked when:

- a Service-invoked Procedure has no Service Submission node;
- more than one Service Submission node exists;
- the node references a different Service from the Procedure relationship;
- no published or release-pinnable invocation contract exists;
- submission mapping is incomplete;
- the node has no downstream executable path;
- an executable trigger node also exists and would create competing start semantics.

## 8. Acceptance criteria

1. Opening a Service-invoked Procedure shows a Service Submission node as the first Canvas node.
2. The node names the linked Service rather than showing a generic citizen form trigger.
3. The node displays contract version, fact count, evidence count and mapping readiness.
4. Selecting it opens submission data, not the generic Trigger Configuration modal.
5. The node cannot be deleted, cloned or converted to another trigger.
6. The first executable node remains designer-controlled and is visibly identified.
7. Existing generic citizen-form trigger nodes are normalized without breaking downstream edges.
8. Non-Service triggers continue to use the existing Trigger node and modal.
9. Procedure execution occurs once after resident review and submission; the new node creates no duplicate runtime trigger.
10. Canvas publication fails with a clear error when the Service submission boundary is invalid.