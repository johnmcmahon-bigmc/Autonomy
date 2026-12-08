# Interactive Camden Housing Resident Demo

## Goal

Create a dependable but genuinely explorable resident-services demonstration. The user can type, select actions, upload evidence and follow materially different journeys without requiring live housing, payments or scheduling integrations.

## V2 journeys

### Damp and mould

1. Natural-language report or guided intent selection
2. Immediate health-risk check
3. Distinct emergency, uncertain-health and non-emergency routes
4. Property lookup and address confirmation
5. Reporting-on-behalf-of-someone-else route
6. Genuine photograph selection, camera capture or drag and drop
7. Browser-side image preview in the resident message
8. Adaptive questions covering affected rooms, extent, immediate property risks and history
9. Priority changes between standard, urgent and emergency routes based on answers
10. Accessible-contact preferences
11. Case creation, evidence summary and duty-manager review
12. Appointment confirmation, alternative slots or access support
13. Case timeline, support services and documents

### General repairs

- Repair classification
- Immediate-danger and vulnerable-resident checks
- Emergency-repair escalation
- Property lookup
- Free-text detail capture
- Alternative appointment selection
- Repair confirmation and tracking

### Existing cases

- Case-reference and postcode lookup
- Current timeline
- Add further information or evidence
- Human handoff

### Rent and tenancy

- Step-up identity verification
- Simulated GOV.UK Pay journey
- Payment receipt and history
- Rent balance
- Tenancy agreement retrieval
- Return to an existing repair case

## Interaction requirements

- Typed answers and action buttons use the same transition engine.
- Action buttons remain in a sticky tray immediately above the composer.
- The sticky tray is hidden while a transition is processing, preventing double submission.
- Every selected or typed answer appears in the transcript.
- Alternative answers cause alternative stages, prompts, priority and appointment outcomes.
- Users can upload their own image from device storage, use a mobile camera or drag and drop on desktop.
- Uploaded image previews are held in the browser session and revoked on restart/unmount.
- The composer clears after submission and is disabled while processing.
- The Camden mark appears in the header, favicon, assistant messages and processing indicator.
- Standard product icons use one Camden green treatment; third-party brand marks retain their actual branding.
- NHS and Citizens Advice service cards use dedicated brand assets.
- The case reference is not shown until a case is created or retrieved.
- Sensitive account information is not shown before step-up verification.

## Visual system

The desktop treatment follows the supplied reference direction:

- wide glass-like header card;
- centred, generous conversation column;
- full-width structured cards rather than oversized chat bubbles;
- compact timeline rows with state pills on the right;
- branded service tiles with explicit Open or Call actions;
- compact document rows;
- elevated payment and receipt cards;
- pale civic background with restrained green accents;
- responsive mobile layouts using the same components.

## Demo architecture

`camdenScenario.ts` contains the typed stage model, context, action catalogue, prompts, branching transition resolver and basic natural-language intent inference. `ResidentShowcase.tsx` renders the scenario and simulated side effects.

The implementation remains deterministic by design. It does not make live MRI, case-management, GOV.UK Pay, SMS, appointment or identity calls. This keeps the sales demonstration repeatable while preserving clear seams for connector-backed adapters later.

The production-style `ResidentLiveConversation` remains separate. A future increment should introduce a shared typed `ConversationItem` or `ui_actions` contract so the live procedure orchestrator can emit the same cards and actions.

## Remaining backlog

- Persist demo state in `sessionStorage`.
- Add hidden presenter controls for stage jumping and scenario presets.
- Add more nuanced validation and clarification for ambiguous free text.
- Add automated component and end-to-end journey tests.
- Replace simulated effects with optional connector-backed adapters.
- Add organisation-managed brand assets rather than static demo assets.
