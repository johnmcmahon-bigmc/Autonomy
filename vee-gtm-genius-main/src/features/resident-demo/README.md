# Resident demo engine

The Camden resident showcase uses a deterministic stage machine so sales demonstrations remain repeatable without live housing, payment, scheduling or notification integrations.

The existing damp, repair, case and rent journeys remain in `camdenScenario.ts`.

The Notice to Quit increment is additive:

- `camdenScenarioWithNotice.ts` composes the existing scenario with the notice capability and intercepts shared property-match and security stages;
- `noticeScenario.ts` contains the tenant-facing Notice to Quit stages, structured notice context, deterministic rules and workflow transitions;
- `simulatedEffects.ts` models HMS, Made Tech Voids, scheduling and notification effects separately from resident-facing processing labels;
- `ResidentShowcase.tsx` renders both the existing journeys and the notice-specific cards.

The notice journey keeps move-out, tenancy end, vacancy, key receipt and early-access authority as separate facts. It creates one stable notice reference, assumes the staff Voids case enters **Coming Up** from system events, and supports inspection changes, key-return changes, workflow handback and withdrawal without creating duplicate cases.

The production `procedure-orchestrator` can later emit the same structured cards and actions through an additive `ui_actions` response contract.
