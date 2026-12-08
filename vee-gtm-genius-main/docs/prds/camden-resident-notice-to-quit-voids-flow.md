# Camden Resident Notice to Quit and Voids Coordination

## Status

Draft for product and engineering review.

## Summary

Enhance the deterministic Camden Housing resident showcase with a complete tenant-facing Notice to Quit journey.

The journey should demonstrate that a resident can give notice conversationally, verify the tenancy, understand what will happen, select a pre-termination inspection, confirm move-out and key-return arrangements, review the notice, submit it, and then track the resulting activity.

Submission should simulate one coordinated transaction across:

- the Housing Management System, as the authoritative tenancy record;
- Made Tech Voids, as the cross-system void case and orchestration view;
- the scheduling service, for the pre-termination inspection;
- resident communications, for confirmations, reminders and requests for further information.

The showcase must remain dependable and deterministic for sales demonstrations. It must expose clear seams for future live connectors without requiring live HMS, scheduling, voids or notification integrations in this increment.

## Product proposition

> Camden Housing helps the resident end their tenancy correctly, then autonomously coordinates the work needed to prepare the home for the next resident.

The tenant-facing experience is not a standalone online form. It is the conversational front door to a durable, event-driven void process.

## Background and repository context

The existing resident showcase supports damp and mould, general repairs, case lookup, rent and tenancy journeys.

The current implementation has:

- a deterministic typed stage model and transition resolver in `src/features/resident-demo/camdenScenario.ts`;
- stage-specific cards and simulated side effects in `src/pages/autonomy/ResidentShowcase.tsx`;
- shared resident-facing cards in `src/components/resident`;
- no live MRI, case-management, payment, identity, scheduling or notification calls.

The welcome screen already establishes a pattern of high-value action shortcuts plus free-text intent recognition. This increment adds **Give notice to quit** as a first-class resident capability.

## Clarifications and operating assumptions

### Coming Up

The staff-facing Voids product label **Coming Up** is retained. It means notice has been given or another potential void event has been recorded. This is a semantic label, not a gap in the process.

A successful resident submission should therefore create or update the corresponding case in the Coming Up stage.

### Event-driven stage changes

The showcase should assume that the HMS and connected operational systems emit events which move or update the staff-facing void card. Officers should not need to drag the card through the normal path.

The resident journey only needs to simulate the effects and show the resident-visible consequences. It does not need to render the staff Kanban board in this increment.

### Tenancy end, vacancy, keys and authority to work

The product must not collapse these into one field:

- contractual or legal tenancy end date;
- planned move-out date;
- property vacated confirmation;
- keys returned;
- authority to access the property;
- authority to commence works;
- tenancy closure recorded in the HMS.

Operationally, inspection or work may be possible before the recorded tenancy end date where the property is vacant and Camden has the required authority or consent. The product must not infer that keys alone end the tenancy or automatically authorise every category of work.

For the showcase, the procedure should use a policy-controlled authority gate:

```text
Work may be planned at any point.

Pre-termination inspection may proceed with an agreed appointment while occupied.

Post-vacancy inspection or works may be released when either:
1. the HMS confirms the tenancy has ended; or
2. vacancy, key receipt and the required early-access authority are all confirmed.
```

Any legal or policy ambiguity must route to a housing officer rather than being decided by free-form AI.

### Snagging

This product uses **Snagging** only for defects found before relet and before the property is marked ready to relet. Post-let defect reporting is outside this increment.

### Lettings handoff

The showcase should assume the Voids service automatically publishes the predicted or confirmed ready-to-relet information to the relevant lettings or allocations process as soon as it is available and sufficiently reliable.

The outgoing tenant journey does not need to show applicant matching, viewing or new-tenancy creation.

## Problem statement

A resident giving notice often has to understand policy, submit tenancy details, arrange access, return keys and respond to follow-up communications across several disconnected channels.

The landlord then has to re-enter the same information into the HMS, create a void record, arrange a survey, plan works and repeatedly contact the resident.

The result is avoidable delay before keys are returned and a longer gap before the property can be relet.

The showcase should demonstrate a better pattern:

1. capture a valid resident goal through conversation;
2. retrieve what Camden already knows;
3. ask only for the information still required;
4. explain important consequences before confirmation;
5. submit one governed transaction;
6. coordinate inspection, access, keys and communications automatically;
7. maintain a resident-visible timeline without requiring the resident to call.

## Goals

1. Add a credible **Give notice to quit** journey to the Camden resident showcase.
2. Demonstrate natural-language and shortcut-based entry into the same capability.
3. Demonstrate scoped identity and tenancy verification before a tenancy-changing transaction.
4. Gather the minimum information needed to prepare and submit the notice.
5. Use the notice period to arrange a pre-termination inspection and key-return plan.
6. Make the cross-system orchestration visible through processing states, confirmations and timeline updates.
7. Demonstrate proactive resident communications and bidirectional workflow handback.
8. Keep the experience deterministic, resettable and reliable for demonstrations.
9. Preserve a production-style separation between conversation, procedure state and simulated connector effects.

## Non-goals

This increment will not:

- provide legal advice or encode every tenancy law scenario;
- handle possession proceedings, abandonment, deceased estates or succession end to end;
- determine disputed tenancy rights;
- make live HMS, scheduling, notification, voids or finance calls;
- implement the staff Voids Kanban experience;
- implement allocations, applicant matching, viewings or new tenancy sign-up;
- implement post-let snagging;
- collect payment or settle arrears;
- require a complete rewrite of the production procedure orchestrator.

## Primary user

A current Camden council tenant who wants to end their tenancy voluntarily and is authorised to do so.

## Secondary users and actors

- a joint tenant;
- a representative attempting to act for a tenant;
- a Camden housing officer reviewing an exceptional case;
- a void surveyor receiving an inspection appointment;
- the HMS, Made Tech Voids, scheduler and notification service as simulated systems.

## Entry points

### Shortcut

Add a visible welcome action:

```text
Give notice to quit
```

The action must carry an exact capability or action identifier. It must not require intent classification.

### Free text

The following examples should resolve to the same journey:

- “I want to end my tenancy.”
- “I am moving out.”
- “How do I give notice?”
- “I need to hand my keys back.”
- “I am leaving my council flat.”

Where the resident only asks for information and is not ready to submit, the assistant should explain the process and offer a clear **Start my notice** action rather than assuming consent to transact.

## Proposed resident journey

### Stage 1: Understand the request

The assistant recognises that the resident wants to end a tenancy.

Example response:

> I can help you give notice, arrange the property inspection and plan how you will return the keys. Before submitting anything, I will show you the proposed tenancy end date and ask you to confirm it.

Actions:

- Start my notice
- Explain what happens
- Speak to a housing officer

### Stage 2: Locate and verify the tenancy

Reuse the existing property lookup pattern:

- house or flat number;
- postcode;
- surname on the tenancy.

Because this changes the tenancy rather than merely reporting a repair, require account-level step-up verification before showing tenancy details or accepting the notice.

The demo may reuse the current security card, using either:

- last four digits of the rent account; or
- date of birth.

Expected simulated effects:

```text
hms.findTenancy
identity.verifyTenancyScope
hms.getTenancySummary
```

### Stage 3: Confirm the tenancy record

Show a structured tenancy card with:

- property;
- tenancy type;
- tenancy start date;
- named tenant or joint-tenancy status;
- current rent frequency;
- a note that final dates and obligations are checked against Camden policy.

Actions:

- Yes, this is the tenancy
- This is the wrong property
- I am acting for someone else

A representative route must not continue to automatic submission. It should gather minimal representative details and route to human review.

### Stage 4: Check for exceptional tenancy circumstances

The assistant should use retrieved HMS facts before asking questions.

The deterministic demo should support:

- sole tenancy, standard route;
- joint tenancy, review route;
- representative, review route;
- transfer or move to another Camden home, clarification route;
- uncertain or disputed end date, review route.

For a joint tenancy, the assistant must not make a legal determination from free text. It should explain that the tenancy is joint and that the notice requires a policy-controlled review.

### Stage 5: Capture intended move and end dates

Ask separately for:

- the date the resident expects to be fully moved out;
- the proposed tenancy end date, calculated or validated by the procedure.

The system should retrieve the notice rule and offer a proposed valid end date rather than asking the resident to calculate it.

Example card:

```text
You plan to move out: Sunday 23 August 2026
Proposed tenancy end: Sunday 30 August 2026
Rent remains due until: Sunday 30 August 2026
```

Actions:

- Use these dates
- Choose a later move-out date
- I am not sure when I can leave

Validation requirements:

- move-out date cannot be silently treated as tenancy end date;
- the proposed end date must not be before the earliest policy-valid date;
- invalid or ambiguous cases route to review;
- dates must be displayed in plain language before confirmation.

### Stage 6: Early vacancy and access

Ask whether the resident expects the property to be completely vacant before the tenancy end date.

Where relevant, ask whether Camden may access the vacant property after all keys have been returned, subject to the tenancy procedure and displayed consent wording.

The interface must explain the distinction:

> Returning the keys and allowing access may help Camden inspect or begin authorised work earlier. Your tenancy end date is recorded separately and will be confirmed in your notice summary.

Actions:

- Yes, I expect to leave earlier
- No, I will remain until the end date
- I am not sure

Any access consent must be stored as a distinct fact. It must not be inferred from the move-out date.

### Stage 7: Arrange the pre-termination inspection

Offer a small number of deterministic appointment slots from the simulated scheduler.

The inspection should be framed as happening before the property is empty where possible, enabling Camden to:

- identify likely repair work;
- record the property condition;
- discuss possible recharges;
- plan compliance activity;
- reduce the time the property remains empty.

Actions:

- Confirm recommended slot
- Choose another time
- I need access support
- I cannot arrange an inspection yet

The access-support route should reuse the established resident-demo pattern.

Expected simulated effects:

```text
scheduler.getAvailability
scheduler.reserveAppointment
voids.attachInspectionPlan
notify.sendAppointmentConfirmation
```

### Stage 8: Plan key return

Capture the intended key-return method:

- hand keys to Camden at an agreed location;
- key-safe or managed collection, where policy permits;
- return at the inspection or another booked appointment;
- I need help arranging this.

Capture:

- anticipated key-return date;
- number or type of key sets at a high level;
- whether any keys are missing;
- contact preference for reminders.

Do not treat the planned key-return date as actual receipt. Actual key receipt remains a later event from the operational system.

### Stage 9: Capture forwarding and move-out information

Ask only for operationally useful information:

- forwarding contact details;
- preferred communication channel after move-out;
- known access needs;
- whether belongings or waste may remain;
- whether there are known repairs or damage Camden should inspect;
- whether meter readings will be provided at key return.

Reason for leaving should be optional and clearly separated from the required transaction.

### Stage 10: Review before submission

Render a full-width Notice Summary card containing:

- tenancy and property;
- proposed tenancy end date;
- expected move-out date;
- early-access position, where applicable;
- pre-termination inspection appointment;
- key-return plan;
- forwarding contact preference;
- exceptional-review status, if any.

Include a concise declaration:

> I confirm that the information shown is correct and I want Camden to process this notice.

Actions:

- Submit my notice
- Change the dates
- Change inspection
- Change key-return plan
- Speak to an officer

No HMS or void-case write should be simulated before explicit submission.

### Stage 11: Submit and coordinate

On confirmation, display an activity sequence that makes the orchestration visible without exposing technical implementation detail.

Suggested labels:

```text
Confirming your tenancy
Recording your notice
Creating the void plan
Booking the inspection
Sending your confirmation
```

Simulated durable effects:

```text
hms.createNoticeToQuit
voids.createOrUpdateCase(stage = coming_up)
scheduler.confirmAppointment
notify.sendNoticeConfirmation
notify.scheduleInspectionReminder
notify.scheduleKeyReturnReminder
```

The effect group must behave as an idempotent transaction in the demo model. Repeated button presses must not create duplicate references or confirmations.

### Stage 12: Confirmation

Show a success card and structured details:

- notice reference;
- property;
- notice received date and time;
- proposed tenancy end date;
- inspection appointment;
- key-return plan;
- next expected update;
- contact method.

Example assistant message:

> Your notice has been recorded. Camden has started planning the property inspection and void work. You can return here to change an appointment, update your move-out arrangements or check what happens next.

### Stage 13: Resident timeline

Show a resident-facing timeline which is related to, but not identical to, the staff Voids stages:

1. Notice received, complete
2. Pre-termination inspection, current or booked
3. Move-out and keys, pending
4. Tenancy closure, pending
5. Final confirmation, pending

Do not expose internal contractor, allocation or cost details to the outgoing resident.

The timeline should be event driven. The showcase may provide deterministic presenter presets or actions to simulate:

- inspection completed;
- move-out details updated;
- keys received;
- tenancy ended in HMS;
- notice withdrawn or changed;
- officer requests further information.

### Stage 14: Ongoing actions

After submission, offer:

- View my notice
- Change my inspection
- Update move-out details
- Change key-return plan
- Withdraw or change my notice
- Speak to a housing officer
- Return to housing services

A change or withdrawal must resume the same task and reference. It must not create a second notice case.

## Proactive communications

The demo should show that communications are coordinated from the workflow rather than sent as disconnected messages.

Resident-visible events include:

- notice confirmation;
- inspection confirmation and reminder;
- request for additional access information;
- move-out reminder;
- key-return reminder;
- confirmation that keys have been recorded;
- confirmation that the tenancy has been closed;
- notification where an officer review changes the proposed date or route.

Each message should deep-link conceptually to the same resident task and retain the notice reference.

## Bidirectional workflow handback

The flow should demonstrate at least one operational handback.

Recommended example:

1. Notice is submitted.
2. The simulated void workflow identifies missing access information.
3. The resident timeline shows **Action needed**.
4. The assistant asks how the surveyor should gain access.
5. The resident answers.
6. The existing workflow resumes and the timeline returns to **On track**.

This demonstrates that the conversation does not end when the transaction is submitted.

## Resident-visible UI components

### Reuse

Reuse where suitable:

- `PropertyLookupCard`;
- `SecurityCard`;
- `AgentCard`;
- `CardHeader`;
- `InfoRow`;
- `ChecklistCard`;
- `ProgressTimeline`;
- `SuccessCard`;
- `OfficerCard`;
- `PrimaryButton`;
- sticky `QuickReplies` tray;
- existing processing indicator.

### Add or extend

Add reusable components where the current catalogue is insufficient:

1. **DatePlanCard**
   - expected move-out date;
   - proposed tenancy end date;
   - plain-language explanation;
   - validation or review state.

2. **NoticeSummaryCard**
   - reviewable grouped facts;
   - clear declaration;
   - edit actions.

3. **AppointmentChoiceCard** or an extension of existing appointment presentation
   - recommended slot;
   - alternatives;
   - access support.

4. **KeyReturnPlanCard**
   - method;
   - date;
   - missing-key state;
   - reminder preference.

5. **ActionRequiredCard**
   - reason the workflow is waiting;
   - requested resident action;
   - due date where applicable.

All components must be responsive and use the existing Camden civic visual treatment.

## Conversation and state model

### Intent

Extend `ResidentIntent`:

```ts
export type ResidentIntent =
  | 'damp'
  | 'repair'
  | 'case'
  | 'rent'
  | 'notice'
  | null;
```

### Suggested stages

The exact names may be refined during implementation, but the stage model should cover:

```text
notice_intro
notice_property_lookup
notice_security
notice_tenancy_confirm
notice_exception_check
notice_dates
notice_early_vacancy
notice_access_authority
notice_inspection_offer
notice_inspection_options
notice_inspection_access
notice_key_return
notice_forwarding
notice_review
notice_submitting
notice_submitted
notice_progress
notice_action_required
notice_change
notice_withdraw_review
```

Shared existing stages should be reused rather than duplicated where the interaction contract is genuinely the same.

### Context additions

Suggested additions to `CamdenDemoContext`:

```ts
noticeReference?: string;
noticeSubmitted: boolean;
tenancyType?: string;
jointTenancy: boolean;
representativeRoute: boolean;
plannedMoveOutDate?: string;
proposedTenancyEndDate?: string;
propertyVacantEarly?: boolean;
earlyAccessConsent?: boolean;
inspectionSlot?: string;
inspectionConfirmed: boolean;
keyReturnMethod?: string;
plannedKeyReturnDate?: string;
missingKeys?: boolean;
forwardingContact?: string;
noticeReviewRequired: boolean;
noticeReviewReason?: string;
noticeStatus?: 'draft' | 'submitted' | 'under_review' | 'accepted' | 'changed' | 'withdrawn';
```

The implementation should avoid storing the entire flow as unstructured transcript text.

## Simulated integration contract

The deterministic demo should name and model effects explicitly, even though no connector is called.

Suggested effect types:

```ts
type ResidentDemoEffect =
  | { type: 'hms.find_tenancy' }
  | { type: 'hms.get_tenancy_summary' }
  | { type: 'hms.create_notice_to_quit' }
  | { type: 'hms.update_notice_to_quit' }
  | { type: 'hms.withdraw_notice_to_quit' }
  | { type: 'voids.create_case'; stage: 'coming_up' }
  | { type: 'voids.update_case' }
  | { type: 'scheduler.get_availability' }
  | { type: 'scheduler.reserve_inspection' }
  | { type: 'scheduler.reschedule_inspection' }
  | { type: 'notify.send_confirmation' }
  | { type: 'notify.schedule_reminder' };
```

The UI can continue to use readable processing labels, but effects should be represented separately so future connector-backed adapters have a stable seam.

## Event model and staff-side implications

The showcase should assume the following events update the staff Voids product automatically:

```text
tenancy.notice.created
void.case.created
inspection.appointment.booked
inspection.completed
property.vacancy.confirmed
property.keys.received
tenancy.ended
void.forecast.updated
void.ready_to_relet.predicted
void.ready_to_relet.confirmed
```

Resident submission produces the first events and places the case in **Coming Up**.

Later events are outside the initial resident transaction but may be simulated in the timeline. The resident interface should not contain logic for moving staff Kanban cards.

## Procedure and decision rules

The flow must use deterministic rules for:

- whether account-level assurance is sufficient;
- whether the tenancy is eligible for the standard demo route;
- the earliest proposed end date;
- whether a joint or representative route requires review;
- whether early access may be recorded;
- whether the notice is ready to submit;
- whether a human must approve or clarify the transaction.

AI-style interpretation may be used to understand free text and phrase explanations. It must not decide:

- whether identity verification passed;
- whether the notice legally ends the tenancy;
- whether joint-tenancy rules are satisfied;
- whether keys alone authorise work;
- whether an exceptional notice is valid;
- whether a system write succeeded.

## Edge cases

### Joint tenancy

Show that a joint tenancy has been detected. Route the notice to review and explain that Camden will confirm the effect and date before the transaction is finalised.

### Acting for someone else

Capture name and relationship, but do not allow automatic submission. Create a review request or handoff.

### Transfer to another Camden home

Do not automatically submit a standard NTQ. Explain that the move may be governed by the transfer or new-tenancy process and route appropriately.

### Resident moves out before the tenancy end date

Keep move-out, key return, access authority and tenancy end as separate facts. Allow planning and authorised activity to begin where the procedure permits.

### Keys returned but tenancy not closed

Show keys as recorded, but retain tenancy status from the HMS. Do not tell the resident the tenancy has ended until the authoritative event is received.

### Tenancy ends but keys are not returned

Show **Action needed** and provide a route to arrange collection or speak to an officer.

### Missing keys

Record the issue, explain possible follow-up and route to the void or housing team where required.

### No available inspection

Offer later slots or create a callback request without blocking notice submission unless policy requires inspection first.

### Resident changes their mind

Support change or withdrawal through the existing notice reference. Display that acceptance may require review depending on timing and current status.

### Invalid or uncertain date

Do not guess. Explain the earliest proposed date or route to review.

### Arrears or rechargeable damage

Do not block notice submission solely in the demo. Explain that account balances and potential recharges are handled separately and remain visible in the resident account.

### Safeguarding or distress

Offer a human handoff. Do not make the resident explain sensitive circumstances to complete the basic route unless operationally necessary.

## Accessibility and content requirements

- Use plain English and UK date formats.
- Do not use “void” as the primary resident-facing term. Prefer “ending your tenancy”, “moving out” and “preparing the property”.
- Explain consequences before the confirmation action.
- Do not hide important dates in conversational prose only. Use structured cards.
- Action buttons and typed answers must use the same transition engine.
- Every submitted answer must appear in the transcript in a resident-readable form.
- The sticky action tray must remain available immediately above the composer.
- Buttons must be disabled while transitions are processing.
- Sensitive verification values must not be repeated in the visible transcript.
- All new cards must work on mobile and desktop.
- Use Camden branding consistently with the existing showcase.

## Analytics and demonstration measures

Capture locally or through the existing product analytics seam:

- journey started by shortcut versus free text;
- tenancy match success;
- step-up completion;
- standard versus review route;
- notice submitted;
- inspection booked;
- key-return plan completed;
- notice changed or withdrawn;
- human handoff selected;
- stage abandonment;
- journey completion time.

For a sales demonstration, success is primarily qualitative:

- the audience understands that the notice is written once and reused;
- the notice period visibly triggers planning before the property becomes empty;
- the resident is kept informed without calling;
- the HMS, Voids and scheduler have distinct responsibilities;
- system events, not manual board movement, drive operational status;
- legal tenancy status, vacancy, keys and work authority are not conflated.

## Acceptance criteria

### Entry and routing

1. The welcome tray includes **Give notice to quit**.
2. Relevant free-text phrases route to the notice capability.
3. Informational questions do not accidentally submit a notice.

### Security and tenancy

4. The resident completes property match and account-level verification before viewing or changing sensitive tenancy information.
5. Sensitive verification values are not echoed in the transcript.
6. The confirmed tenancy is displayed in a structured card.

### Dates and authority

7. Move-out date and proposed tenancy end date are stored and displayed separately.
8. Early vacancy, key return and access authority are stored separately.
9. The flow does not state that keys alone end the tenancy.
10. An ambiguous or exceptional route invokes review rather than an invented decision.

### Inspection and keys

11. The resident can confirm or change a pre-termination inspection.
12. The resident can record access support.
13. The resident can choose a key-return plan and planned date.
14. Actual key receipt remains an external event, not a resident-entered completion.

### Review and submission

15. The full notice summary is shown before submission.
16. No notice write is simulated until the resident explicitly confirms.
17. Submission produces one stable notice reference.
18. Repeated clicks cannot create duplicate notice cases.
19. Submission visibly simulates HMS, Voids, scheduling and notification activity.
20. The corresponding staff case is assumed to enter **Coming Up** automatically.

### Progress and handback

21. The resident receives a confirmation and timeline.
22. The timeline can represent an action-required handback.
23. Supplying the missing information resumes the same task.
24. Change and withdrawal actions reuse the same notice reference.

### Demo quality

25. Restart returns all notice state to its initial values.
26. The complete happy path is deterministic and can be repeated reliably.
27. Existing damp, repair, case and rent journeys continue to work.
28. Mobile and desktop layouts remain usable.

## Recommended test scenarios

### Scenario A: Standard sole-tenant journey

- Resident selects Give notice to quit.
- Property and account are verified.
- Resident accepts the proposed dates.
- Resident books a pre-termination inspection.
- Resident selects a key-return plan.
- Notice is reviewed and submitted.
- Confirmation shows a reference, dates, inspection and timeline.

### Scenario B: Early move-out

- Resident expects to vacate before the tenancy end date.
- Resident records early-access consent.
- Summary shows move-out, keys, access authority and tenancy end separately.
- Submission does not claim the tenancy ends on key return.

### Scenario C: Joint tenancy

- HMS summary indicates joint tenancy.
- Flow enters review route.
- Resident can supply details but cannot receive an automatic validity decision.
- Handoff preserves the gathered information.

### Scenario D: Representative

- User selects acting for someone else.
- Representative details are captured.
- Automatic notice submission is prevented.
- Officer handoff receives the tenancy and conversation summary.

### Scenario E: Workflow handback

- Notice has been submitted.
- Simulated workflow requests access information.
- Resident provides it.
- Same notice reference resumes and returns to On track.

### Scenario F: Change or withdrawal

- Resident opens an existing notice.
- Chooses change or withdraw.
- Reviews the consequence and confirms.
- Existing reference and timeline are updated rather than duplicated.

## Implementation approach

### Phase 1: Scenario model

- Extend `ResidentIntent` and `CamdenDemoContext`.
- Add notice stages, actions, prompts and free-text inference.
- Add deterministic date and exception rules.
- Define explicit simulated effect types.

### Phase 2: Resident UI

- Add the welcome shortcut and notice-specific cards.
- Add the review, confirmation and progress timeline.
- Add change, withdrawal and action-required handback routes.

### Phase 3: Test and presenter reliability

- Add unit tests for transition rules and date separation.
- Add component or end-to-end tests for the six scenarios.
- Add presenter presets or stage jumping only if they can be hidden from the resident experience.

## Engineering notes

Adding this journey directly to the current `camdenScenario.ts` and `ResidentShowcase.tsx` files will materially increase their size.

The implementation should use the refactor already anticipated by the resident-demo README where practical:

```text
src/features/resident-demo/
  types.ts
  camdenScenario.ts
  noticeScenario.ts
  demoInterpreter.ts
  simulatedEffects.ts
  useResidentDemo.ts
```

A full rewrite is not required. The immediate objective is to keep:

- deterministic transition logic outside the rendering layer;
- structured context outside transcript prose;
- simulated connector effects distinct from assistant processing labels;
- shared cards reusable by the eventual live procedure orchestrator.

## Definition of done

The increment is complete when a presenter can start from the Camden Housing welcome screen and demonstrate a resident giving notice, validating the tenancy, understanding and confirming the dates, arranging an inspection, planning key return, submitting the notice, and tracking the resulting case.

The demonstration must clearly show that one resident interaction coordinates the HMS, Made Tech Voids, scheduling and communications, while retaining explicit human review for legally or operationally ambiguous cases.