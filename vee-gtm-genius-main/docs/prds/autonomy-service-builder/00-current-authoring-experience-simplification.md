# PRD 00: Current Authoring Experience Simplification

**Status:** Implementation-ready  
**Product area:** Autonomy Public Services  
**Primary users:** Service designers, policy owners, case configuration administrators  
**Related issue:** #779

## 1. Purpose

The current authoring experience exposes internal implementation concepts, static fixture values and several actions that are either misleading or not fully executable. This undermines confidence before a user reaches the more differentiated service-building capabilities.

This PRD removes that friction without changing the underlying product architecture. It is the corrective foundation for the wider Service Builder suite.

## 2. Product outcome

A service designer should be able to answer, from the interface alone:

1. What does this control or node do?
2. What governed information does it use?
3. What happens on each outcome?
4. Is the action genuinely executable?
5. What is technical metadata rather than a decision they must make?

## 3. Problems to solve

### 3.1 Mixed sources of truth

The service Overview uses static registry values for live procedure counts while the Procedures workspace uses persisted records. The same service can therefore show different totals.

### 3.2 Policy implementation language

The Policy Gate interface exposes target decision keys such as `hazard.route`, technical outcomes and controls without sufficient context. A user should see the business question, the controls considered and the operational result.

### 3.3 Broken cross-procedure selection

Procedure Invocation passes a route slug to a hook that expects a persisted service-area UUID and can include the procedure currently being edited. This produces empty or invalid selections and permits self-invocation.

### 3.4 Inconsistent connector node configuration

Connector modals use inconsistent product names, icon resolution, card treatments and sidebar widths. Some user-facing labels expose internal field names such as `Primary object`.

### 3.5 Non-functional conversation primitives

The ordinary node palette includes orchestration markers and runtime stubs that do not all perform the action their names imply.

### 3.6 Fake persistence

The Guidance tab uses local React state. Saving only clears the dirty flag and does not persist, version or affect runtime behaviour.

### 3.7 Competing Resident Experience concepts

Policy analysis presents a Resident Experience tab even though the procedure-level immutable Resident Experience contract is the editable source of truth.

### 3.8 Technical identifiers as primary inputs

Control decisions and case property keys are presented as things users must understand or type, even where the system can generate or resolve them.

## 4. Scope

### 4.1 Included

- persisted live procedure counts on Overview;
- Policy Gate renamed to **Policy check**;
- human-readable decision metadata and outcome labels;
- Procedure Invocation renamed to **Start another procedure**;
- service-area slug resolution and self-exclusion;
- connector icon aliases and shared modal layout;
- `Primary object` renamed to **Area** in user-facing copy;
- ordinary node palette restricted to executable authoring actions;
- Guidance removed until backed by a runtime contract;
- policy analysis tab renamed to **Suggested resident facts**;
- case property keys generated automatically;
- regression tests for each defect.

### 4.2 Excluded

- full AI procedure generation;
- new authentication architecture;
- new connector adapters;
- a complete redesign of the policy runtime;
- implementation of Ask Resident or escalation round-trips, except hiding or disabling them safely until real.

## 5. Detailed requirements

### 5.1 Shared procedure count

- Overview must query the same persisted service-area procedure source as Procedure Studio.
- Only `status === 'live'` counts as live.
- Loading state must not briefly show a static value.
- Error state may show an em dash and a retriable message, but must not fall back to a fixture.
- Procedure publish, retirement and deletion must invalidate both screens.

### 5.2 Policy check language

Display:

- title: **Policy check**;
- field label: **What should policy decide here?**;
- decision label and business question;
- description of the operational consequence;
- number and titles of mapped approved controls;
- control source and governance status;
- output labels: **Continue** and **Needs review**.

The runtime may retain `allow` and `deny` handle identifiers for compatibility. `needs_review` must conservatively follow the review route.

Technical decision keys must appear only under an Advanced disclosure.

### 5.3 Start another procedure

- Resolve the route service-area slug to the persisted service-area UUID.
- Query staged and live procedures only.
- Exclude the current procedure by both overlay ID and star definition ID.
- Preserve pinned immutable Resident Experience contract selection.
- Empty state: **No other staged or live procedures are available.**
- Description: **Hand off this case to another published procedure.**

### 5.4 Connector modal consistency

- Add icon aliases for all user-facing connector names, including `MRI Housing`.
- Shared header and Available Data sidebar must fill the allocated grid column.
- Selectable capability cards must use the standard rounded selectable-card component.
- The visible label `Primary object` becomes **Area** or **What are you updating?**.
- Saved configuration continues using `primaryObject` for compatibility.

### 5.5 Conversation node palette

Remove from ordinary procedure authoring:

- Resident Message;
- Intent Router;
- Capture / Clarify.

These are generated front-door orchestration concerns.

Keep **Start another procedure**.

Hide or clearly mark unavailable until executable:

- Ask resident;
- Escalate to a person;
- any response action that records a marker without completing a real external action.

The publish validator must reject unavailable node types even when present in a legacy canvas.

### 5.6 Guidance removal

- Remove the Guidance tab from Train navigation and route handling.
- Remove or quarantine the local-only panel.
- Existing URLs should redirect to the default Train section rather than render a blank page.
- A future replacement requires persisted, versioned and runtime-consumed communication behaviour.

### 5.7 Suggested resident facts

- Rename policy analysis tab from Resident Experience to **Suggested resident facts**.
- Add helper text: **These suggestions can be reviewed when configuring a procedure's Resident Experience.**
- Make clear that accepting a control or analysis proposal does not automatically change a live resident journey.
- Do not provide editing controls that compete with the procedure Resident Experience workspace.

### 5.8 Human-readable decisions and controls

A decision must expose:

- key;
- label;
- question;
- description;
- supported outcomes.

A control must expose:

- statement and consequence;
- mapped decision labels;
- required facts;
- accountable owner;
- severity;
- governance status;
- provenance.

Raw keys remain available under Advanced details.

### 5.9 Automatic case property keys

- Generate the technical key from the label using the existing normaliser.
- Remove the Key field from the default property creation flow.
- Show the generated key as read-only secondary text.
- Allow an Advanced override before first publication.
- On collision, append a deterministic suffix such as `_2`, `_3`.
- Preserve key immutability after publication.

## 6. User journeys

### 6.1 Add a case property

1. User enters **Affected room**.
2. System previews `Technical key: affected_room`.
3. User chooses type and classification.
4. Save succeeds without requiring technical naming.

### 6.2 Configure a policy checkpoint

1. User adds **Policy check**.
2. User selects **Choose the investigation route**.
3. The interface explains the question, controls, facts and outcomes.
4. The Canvas shows labelled Continue and Needs review branches.

### 6.3 Hand off to another procedure

1. User adds **Start another procedure**.
2. Only other staged or live procedures appear.
3. User selects an immutable contract or latest-published behaviour.
4. The current procedure cannot be selected.

## 7. Analytics

Capture:

- policy check configured;
- decision selected;
- technical details opened;
- procedure hand-off configured;
- unavailable node publish blocked;
- property key collision resolved;
- Guidance legacy route redirect.

## 8. Acceptance criteria

1. Overview and Procedures show the same live procedure count.
2. No ordinary authoring screen requires a decision key or property key.
3. Policy check shows mapped controls and labelled outcomes.
4. Start another procedure works from a slug route and excludes self.
5. MRI Housing uses the correct icon and shared modal layout.
6. Guidance is no longer presented as saveable functionality.
7. Policy analysis presents read-only suggested resident facts.
8. Non-executable conversation nodes cannot be newly authored or published.
9. Existing compatible runtime identifiers continue to execute.
10. Targeted frontend and database regression tests pass.
