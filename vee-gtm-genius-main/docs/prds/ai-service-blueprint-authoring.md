# PRD: AI-assisted service blueprint authoring

## Status

Implemented in this change as the first end-to-end increment: governed policy-pack analysis, source-linked control proposals, a low-effort review experience and generic resident/procedure/integration recommendations.

## Product vision

A service designer should be able to:

1. create a service;
2. upload policy, procedure and service-standard documents;
3. place those documents in a policy pack;
4. ask Autonomy to derive the first working service context;
5. connect the required systems in a governed procedure;
6. adjust the resident experience only where the system cannot derive it safely;
7. publish the service so a resident or customer can use it.

The model is intentionally domain-neutral. The same architecture must support a housing hazard report, a digital-bank dispute, a benefits application, a planning enquiry or another regulated service.

## Product principle

> AI interprets and proposes. Accountable people approve. Procedures orchestrate. Connectors translate. The runtime enforces the published version.

Uploading documents must do more than attach citations. Governed sources should produce a useful first draft of the service while retaining a clear human approval boundary.

## User-experience objective

The user should not be asked to transcribe policy into dozens of blank forms.

The default experience is:

```text
Add sources
→ Analyse sources
→ See a service blueprint
→ Accept recommended controls
→ Review only conflicts or low-confidence interpretations
→ Connect systems and publish
```

### Workload rules

- High-confidence, non-conflicting proposals can be accepted together.
- A proposal always includes target decisions, required facts, outputs, provenance, severity and a suggested accountable owner.
- The user reviews exceptions, not every field.
- Accepted controls remain editable before publication.
- AI proposals never alter a live service automatically.
- Re-analysis reuses a completed run when the source manifest has not changed unless the user explicitly requests a fresh run.

## What Autonomy derives

### 1. Policy controls

Source-linked proposed:

- Must controls;
- Must-not controls;
- Requires-review controls;
- target decisions;
- required facts;
- applicability conditions;
- decision outputs;
- severity and violation behaviour;
- accountable owner role;
- interpretation rationale;
- exact source passages and confidence.

### 2. Resident experience context

The analysis proposes semantic facts and questions, including:

- fact key;
- resident-facing label;
- value type;
- why it is required;
- journey stage;
- when it is required;
- suggested question wording.

These are recommendations. The published Resident Experience contract remains versioned and reviewable.

### 3. Procedure context

The analysis proposes a lightweight sequence of procedure stages and identifies the policy decisions each stage must support.

### 4. Integration requirements

The analysis identifies **capabilities**, not vendors, for example:

```text
property.lookup_occupancy
identity.resolve_customer
account.read_balance
case.create
communication.send_confirmation
```

A procedure then binds those capabilities to the connected system available in that service.

## How the resident front end communicates with NEC Housing

The resident front end should not contain NEC-specific code.

It operates through three contracts:

### A. Resident fact contract

The Resident Experience collects or confirms semantic facts, for example:

```text
resident.surname
property.house_number
property.postcode
```

### B. Procedure capability contract

A Data Source node declares that it needs a capability such as:

```text
property.lookup_occupancy
```

The node maps ancestor facts into the capability inputs.

### C. Connector adapter contract

The NEC Housing connector declares that its `ReadTenancy` operation fulfils `property.lookup_occupancy`, including:

```text
Inputs
- resident.surname
- property.house_number
- property.postcode

Canonical outputs
- resident.id
- tenancy.id
- property.id
- property.address
- resident.vulnerability_flags
```

The connector adapter translates those canonical fields to NEC's actual API request and response. MRI, Aareon or a banking core would implement the same capability with different vendor mappings.

### Runtime sequence

```text
Resident enters house number, postcode and surname
        ↓
Resident Experience stores semantic facts
        ↓
Procedure reaches property.lookup_occupancy Data Source node
        ↓
Node maps semantic facts to the selected connected system
        ↓
NEC adapter executes ReadTenancy
        ↓
Canonical property and tenancy facts return to the procedure
        ↓
Resident confirms the matched property
```

This keeps the front end reusable and makes the procedure portable between systems.

## Architecture

```text
Governed documents
        ↓
Asynchronous AI analysis
        ↓
Service blueprint + proposed controls
        ↓
Human acceptance / exception review
        ↓
Approved controls
        ↓
Deterministic compilation and publication
        ↓
Resident contract + governed procedure
        ↓
Capability-bound connector operations
        ↓
Tenant/customer interaction
```

## Governance boundary

### AI may

- identify obligations, prohibitions, exceptions and evidence requirements;
- propose controls and semantic decisions;
- propose resident facts and questions;
- propose procedure stages and connector capabilities;
- identify duplicates, conflicts and uncertainty;
- explain its interpretation and confidence.

### AI may not

- publish a control without a human acceptance action;
- change an active policy pack;
- silently resolve conflicting binding sources;
- invent vendor-specific fields or actions;
- make the resident front end call a system of record directly;
- reinterpret full documents independently for every resident request.

## Data model

### `policy_pack_analysis_runs`

Stores the source-manifest hash, model and prompt version, progress, blueprint, counts, status and errors for an auditable analysis run.

### `policy_control_proposals`

Stores structured proposed controls outside the executable policy boundary. A proposal becomes a `policy_pack_control` only after acceptance.

### Accepted control lineage

Accepted controls use origin `ai_proposed`, retain exact source references and record the accepting user and time.

## Analysis execution model

The analysis runs asynchronously:

1. create or reuse an analysis run;
2. analyse each source independently using bounded source chunks;
3. persist progress;
4. synthesise candidates across the pack;
5. detect duplicates and conflicts;
6. save proposals and blueprint;
7. allow the UI to poll the run.

This avoids the previous large synchronous compiler request and lets the user leave the screen while analysis continues.

## Train user experience

The policy-pack screen contains:

1. **Governed sources**;
2. **AI service blueprint**;
3. **Approved policy controls**;
4. publication actions.

The blueprint has three views:

- Controls;
- Resident experience;
- Procedure and systems.

### Proposal actions

- Accept;
- accept all recommended;
- skip;
- inspect reasoning and source passage;
- edit the accepted control before publication.

Proposals with conflicts cannot be bulk accepted.

## Publication readiness

Publication remains deterministic. Approved controls require:

- at least one target decision;
- an accountable owner;
- source provenance or governance rationale.

The UI validates these requirements before the database compiler is called.

Pending AI proposals do not block publication. They are recommendations, not unapproved controls. This avoids forcing a user to process speculative output merely to publish an otherwise valid pack.

## Functional requirements delivered

- Start analysis from a draft or review policy pack.
- Reuse an unchanged completed analysis unless fresh analysis is requested.
- Run analysis asynchronously and expose progress.
- Generate structured, source-linked proposals.
- Generate resident facts, procedure stages and integration capability recommendations.
- Show confidence, reasoning, owner, decisions and exact supporting passage.
- Accept one proposal as an approved control.
- Accept all high-confidence, non-conflicting proposals in one action.
- Reject a proposal without creating a control.
- Preserve structured conditions, facts, outputs and provenance when an accepted control is later edited.
- Keep deterministic compilation and runtime evaluation unchanged.
- Deploy the new analysis function through the policy-runtime workflow.

## Follow-on increments

### Connector capability binding

Move connector operation contracts from static catalogue metadata into versioned server-side connector manifests. Canvas should dynamically list connected operations capable of fulfilling each blueprint requirement.

### Apply resident recommendations

Allow a user to apply proposed facts and questions into a new draft Resident Experience contract, with a diff before publication.

### Apply procedure skeleton

Allow a user to create a draft Canvas skeleton from proposed stages and capability requirements, without overwriting existing nodes.

### Change impact

When sources change, compare the new blueprint with the published version and show affected controls, resident questions, connector inputs and procedure routes.

## Acceptance criteria

1. A user adds three indexed sources to a draft pack and selects **Analyse sources**.
2. The request returns immediately and progress continues after leaving the screen.
3. The completed blueprint contains source-linked control proposals and service recommendations.
4. **Accept recommended** creates approved controls without retyping the generated fields.
5. A conflicted proposal is excluded from bulk acceptance.
6. Accepted controls retain structured source references and show `AI proposed · human approved`.
7. Publication still compiles only approved controls.
8. No resident session is affected until the pack is published.
9. The interface explains that resident facts are mapped through procedure connector capabilities rather than calling NEC or another vendor directly.
