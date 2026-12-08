# PRD 02: Guided Service Setup and Readiness

**Status:** Proposed  
**Product area:** Procedures  
**Primary user:** Service designer or service owner  
**Primary outcome:** A user commissions a service procedure with a small set of meaningful choices and receives a clear readiness assessment before generation.

## 1. Problem

Creating a procedure currently begins too close to the implementation layer. A user can create a blank procedure and immediately face a Canvas containing technical node categories, policy decisions, mappings and runtime concepts.

Autonomy already knows much of what should shape the procedure:

- the service area;
- approved policy packs and decisions;
- analysed service requirements;
- available connector capabilities;
- case types;
- communication channels;
- organisational roles;
- Resident Experience runtime components.

The product should gather only the genuinely local choices that cannot be derived safely.

## 2. Product vision

> Creating a service should feel like commissioning a governed operating model, not starting a blank workflow diagram.

The Canvas remains fully available. Guided setup creates the first credible starting point on it.

## 3. Entry points

### 3.1 Add procedure

Replace the immediate blank-procedure form with a short guided setup.

### 3.2 Existing blank procedure

Show a readiness panel and offer **Generate suggested procedure**.

### 3.3 Existing manually authored procedure

Do not force setup. Offer **Assess against policy and systems** and generate additions as a diff.

## 4. Setup flow

### Step 1: Define the service outcome

Required:

- internal procedure name;
- resident-facing outcome or service purpose;
- service area;
- service owner.

Optional:

- concise description;
- intended audience;
- known exclusions.

Example:

```text
Name: Report damp and mould
Outcome: Record, assess and route a resident's damp and mould report safely.
```

### Step 2: Select governed context

Select or resolve:

- policy pack;
- decision model;
- service-requirement model;
- effective date or release context.

The system should recommend the active pack for the service area and explain any alternatives.

### Step 3: Select operational record

Choose:

- case type;
- no case required;
- external-system record only;
- case created conditionally.

Show compatibility between required service facts and published case properties.

### Step 4: Choose systems and channels

Show only connected or administratively permitted capabilities relevant to the service requirements.

Examples:

- property and tenancy lookup;
- rent account retrieval;
- repair creation;
- case creation;
- document upload;
- GOV.UK Notify;
- SMS, WhatsApp or email;
- payment.

The user chooses capabilities, not vendor API names.

### Step 5: Confirm local operating choices

Ask only unresolved items such as:

- who owns human-review exceptions;
- out-of-hours route;
- service operating hours;
- local discretionary route;
- contractor or team destination;
- channel availability;
- fallback when a connector is unavailable.

Where the policy or organisation already defines a value, show it as resolved rather than asking again.

### Step 6: Review readiness

Show grouped checks:

- policy and decisions;
- facts and evidence;
- systems;
- case configuration;
- access and assurance;
- communications;
- human review;
- release prerequisites.

Primary action:

- **Generate suggested procedure** when generation can proceed.

Secondary actions:

- resolve blocking issue;
- continue manually;
- save setup as draft.

## 5. Readiness states

### Ready

All deterministic generation inputs are present.

### Ready with choices

Generation can proceed, but some routes will be marked for review.

### Missing prerequisites

One or more blockers prevent a valid executable flow.

### Unsupported capability

The policy or service requirement expects a capability that is not connected or not permitted for this service.

### Conflicting governance

Source or access policies conflict and require an accountable decision.

## 6. Example readiness summary

```text
Ready to generate

✓ Camden Housing Hazards policy pack v4
✓ 7 executable policy decisions
✓ Housing Hazard case type v3
✓ Property and tenancy lookup
✓ Repair creation
✓ Resident confirmation through GOV.UK Notify
△ Out-of-hours ownership needs review
△ Vulnerability data is staff-only in the resident runtime
```

## 7. Functional requirements

### 7.1 Context resolution

- Resolve service-area route slugs to persisted IDs.
- Recommend the active published policy pack and latest compatible case type.
- Show why a recommendation was made.
- Persist exact selected IDs and versions in the setup draft.

### 7.2 Capability matching

- Match service requirements to connector capabilities using stable capability keys.
- Distinguish connected, available, coming soon, denied and unsupported.
- Do not offer a capability solely because a connector card exists.
- Show which required facts the capability can provide or consume.

### 7.3 Access and assurance preview

For each selected resident-facing capability, show:

- runtime availability;
- minimum identity assurance;
- required service relationship;
- required resource binding;
- accepted methods;
- resident-visible fields;
- fallback route.

### 7.4 Draft persistence

Setup must persist so the user can leave and return.

Store:

- completion state;
- selected artefacts;
- unresolved choices;
- generated readiness result;
- user and timestamp;
- source manifest hash.

### 7.5 Manual path

A user may still start with a blank Canvas.

The product must:

- explain what will not be generated;
- retain readiness checks;
- allow later assessment and suggested additions;
- never hide the Canvas.

## 8. UX requirements

- Maximum six primary steps.
- Use human language, not database keys.
- Show technical IDs only under Advanced details.
- Use a sticky summary on tablet and desktop and a review sheet on mobile.
- Every blocking item links directly to the screen that resolves it.
- Saving a draft provides a visible persisted state.

## 9. Permissions

- Service designers may create setup drafts.
- Policy owners may select or change governed context.
- Connector administrators control availability, not the procedure author.
- Case administrators publish case types.
- Only authorised service owners may approve generation choices for release.

## 10. Analytics

Capture:

- setup started and completed;
- generation readiness achieved;
- blocker categories;
- manual blank-canvas path chosen;
- recommended artefact accepted or changed;
- time from procedure creation to first valid Canvas;
- number of local choices required.

## 11. Acceptance criteria

1. Adding a procedure opens guided setup by default.
2. The user can still choose a blank Canvas deliberately.
3. The system recommends applicable policy, case and capabilities.
4. Readiness distinguishes missing, denied and unsupported capabilities.
5. Access and assurance requirements are visible before generation.
6. Setup is persisted and resumable.
7. The generation action opens the resulting procedure on the existing Canvas.
8. Existing manually authored procedures can be assessed without being overwritten.
9. Every blocker links to a corrective action.
10. The Damp and Mould reference service can reach Ready with the existing Housing policy, case and MRI/GOV.UK Notify foundations.
