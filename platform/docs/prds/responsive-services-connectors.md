# PRD: Responsive Services, Service Workspaces and Connectors

## Objective

Extend the responsive quality established in Train to the Services landing page, every service-area workspace screen, the important drill-down screens, and the organisation-wide Connectors experience.

The product must recompose for desktop, iPad and iPhone. It must not render a desktop interface at a smaller width and rely on wrapping, truncation or horizontal scrolling to survive.

The goal is not merely that every route fits on a phone. Each device should support the work that is realistic on that device:

- desktop supports oversight, comparison and complex configuration;
- iPad supports full service administration, review and most editing;
- iPhone supports monitoring, triage, approval, focused configuration and guided flow editing.

## Scope reviewed

### Organisation-level screens

- `/public-services` Services landing page;
- `/public-services/routine/:templateId` shared routine canvas;
- `/public-services/connectors` connector catalogue;
- `/public-services/connectors/:connectorId` connector detail and setup.

### Primary service workspace

- service Overview;
- Cases;
- Case detail and human review;
- Procedures;
- procedure Canvas;
- Resident Experience editor;
- Train, for integration and navigation consistency only;
- XFlow;
- Outcome catalogue;
- ROI / outcomes dashboard;
- Case configuration.

### Reachable secondary and legacy screens

- execution detail;
- Assurance;
- Releases;
- Flow store and procedure registry;
- Test;
- Publish / Deploy;
- Understand / Analyse;
- Monitor / Operator;
- Data governance;
- Audit log.

## Current-state findings

The shared shell is now responsive, but many screens still use desktop-first composition inside it.

### Repeated structural problems

1. **List-detail screens stack the whole list above the selected record.** Procedures, XFlow, Outcome catalogue and Case configuration use a permanent desktop left pane. Below the desktop breakpoint, the pane becomes a full-width block, which forces the user to scroll through the catalogue before reaching the thing they selected.

2. **Actions remain at the top of very long mobile pages.** Case configuration, Resident Experience, procedure management and release controls can require the user to scroll a long distance before saving, publishing or deciding.

3. **Controls wrap rather than recompose.** Filter chips, status tabs, large action clusters and tab labels can become crowded or inconsistent. Wrapping also changes the visual hierarchy unpredictably.

4. **Desktop density is retained on mobile.** Case records, executions, proposals and connector details expose too many badges and metadata fields at once. Important operational signals compete with descriptive information.

5. **Some functionality disappears on mobile.** The Connectors category sidebar is hidden below `lg`, but there is no mobile category selector. Mobile users can search but cannot browse or filter by category.

6. **Complex screens lack a deliberate mobile mode.** Case review, XFlow inspection, case-type authoring and Canvas editing need focused mobile workflows rather than a narrower copy of the desktop layout.

7. **Duplicate legacy routes risk duplicate responsive implementations.** Assurance and Test overlap; Releases and Deploy overlap; ROI, Outcomes and Understand overlap; XFlow and Operator overlap; Procedures and Flow store overlap. Responsive work should not preserve multiple competing versions without an explicit product decision.

## Experience principles

- Reuse the visual language and interaction model established in responsive Train.
- Preserve one route and one underlying state model across breakpoints.
- Use selectors, drawers and focused sections below the width where comparison is genuinely useful.
- Keep the most consequential action reachable without scrolling back to the top.
- Reserve badges for status, risk and immutable state. Use ordinary text for metadata.
- Never make a primary action hover-only.
- Prefer progressive disclosure over dense cards.
- Use the same Lucide icon family and Made Tech evergreen/mint palette throughout.
- Keep selected entity, filter, tab and section state in the URL when it is meaningful to navigation or sharing.
- Treat iPhone as a valid operational device, not a read-only fallback.

## Responsive composition

| Width | Product composition |
|---|---|
| `<768px` | Sticky compact header, service-specific or global bottom navigation, single-column focused content, selectors and bottom sheets, sticky action dock, full-screen editors |
| `768–1023px` | Sticky compact header, horizontal workspace navigation, single focused workspace, side sheets and two-column content where useful |
| `1024–1279px` | Global rail plus compact service rail, responsive master-detail selectors, denser cards and contextual inspectors |
| `≥1280px` | Full global and service navigation, persistent master-detail panes, multi-column dashboards and contextual editing |

## Navigation model

### Organisation-level mobile navigation

The current mobile bottom navigation appears only inside a service workspace. Services and Connectors therefore lose the useful persistent navigation that Train benefits from.

Add an organisation-level mobile navigation mode for routes without service workspace items:

1. Services;
2. Command Centre;
3. Connectors;
4. Settings;
5. More / Account.

Inside a service, retain the existing service-specific bottom navigation:

1. Overview;
2. Cases;
3. Procedures;
4. Train;
5. More.

The service drawer and More sheet continue to expose XFlow, Outcomes, ROI, Case configuration, Connectors and Settings.

### Canonical responsive components

Create shared components before redesigning individual screens:

- `ResponsiveMasterDetail`: persistent list and detail on desktop; selector and drawer on tablet/mobile;
- `MobileActionDock`: safe-area-aware sticky primary and secondary actions above bottom navigation;
- `ResponsiveSegmentedControl`: short mobile labels, full desktop labels, no overlapping text;
- `FilterSheet`: searchable mobile filter and category selection with active-filter summary;
- `EntitySelector`: selected record summary that opens a list drawer;
- `ResponsiveRecordRow`: consistent status, priority, summary and metadata hierarchy;
- `MobileDetailSections`: focused sections or tabs for long operational records;
- `ResponsivePageActions`: full-width or overflow actions below the small breakpoint;
- `EmptyState`, `LoadingState` and `ErrorState` variants that remain consistent across services.

These components should be used by Procedures, XFlow, Outcome catalogue, Case configuration and Connectors rather than implementing five similar responsive patterns separately.

## Screen-by-screen plan

## 1. Services landing page

### Current issue

The page is already technically responsive, but the mobile experience remains long and presentation-led. The hero, large platform panel, savings panel, service cards, operational overview and shared routines all compete vertically. Service cards retain a desktop-style minimum height and secondary metrics.

### Target experience

#### iPhone

- Compact brand and value proposition; reduce the opening vertical footprint.
- Show total savings and live-service count as a compact outcome summary rather than a large two-column hero panel.
- Present service areas as high-information list cards with icon, status, short description, savings and one operational metric.
- Keep the whole card tappable and avoid hover-dependent movement.
- Move Operational overview into a compact two-column metric grid.
- Place Shared service routines in a collapsed or clearly secondary section.
- Add organisation-level bottom navigation.

#### iPad

- Retain the richer outcome panel, but use balanced two-column service cards.
- Keep key service information above the fold in landscape.
- Support portrait without tall empty card areas.

#### Desktop

- Retain the present visual ambition, while standardising card hierarchy and removing unnecessary minimum heights.

## 2. Service Overview

### Current issue

The screen includes five metrics, a second navigation bar, a live execution queue and an attention queue. On mobile the metrics form an uneven two-column grid, the navigation duplicates the shell, and SLA information disappears because it is hidden below `md`.

### Target experience

- Use a two-column mobile metric grid with the fifth metric spanning the row or a horizontally scrollable metric strip.
- Keep SLA or statutory risk visible on mobile; do not hide it as secondary metadata.
- Replace duplicated primary navigation with a smaller Quick actions section containing only secondary destinations such as Assurance and Releases.
- Add a mobile switch between `Live` and `Needs attention` rather than rendering both long queues consecutively.
- Use a consistent execution row that gives priority to intent, status, SLA and case/resident context.
- Keep the Procedures action available through the page header or action dock.

## 3. Cases list

### Current issue

The basic single-column list works, but filter buttons wrap, configuration competes with operational work, and rows contain several status pills before the summary.

### Target experience

- Sticky search and horizontally scrollable filter chips on mobile.
- Show result count and active filter clearly.
- Move Configure case types into the page overflow or service More navigation on mobile.
- Use card-like rows with one primary status, one exceptional risk label and concise metadata.
- Keep human-review and overdue cases visually prioritised without relying only on colour.
- Preserve search and filter state in the URL.

## 4. Case detail and human review

### Current issue

The current caseworker screen renders active review panels, case facts, XFlow, activity, notes, linked executions, deadlines and evidence on one long page. Policy and evidence context are shown as raw JSON. The review decision buttons can scroll out of reach.

### Target experience

#### Mobile information architecture

Use focused sections:

1. Review;
2. Case;
3. Activity;
4. XFlow;
5. Evidence.

- Open directly on Review whenever a task is active.
- Show the task reason, source evidence and applicable controls as human-readable cards, not raw JSON.
- Keep decision rationale and outcome actions in a sticky action dock.
- Require confirmation for consequential outcomes.
- Combine deadlines, evidence and linked executions into their relevant focused sections.
- Keep the case reference, status, priority and next deadline in a compact sticky summary.
- Make Notes a mobile composer with a full-width Add action.

#### iPad and desktop

- iPad portrait uses focused sections with an optional summary rail.
- Desktop retains the two-column caseworker workspace, but uses the same readable policy and evidence components.

## 5. Procedures

### Current issue

At smaller widths the procedure list appears above the selected procedure, so users can scroll through every procedure before reaching the detail. The detail header has status, Canvas, Resident Experience and Delete actions competing in one row.

### Target experience

- Reuse the responsive Train master-detail pattern.
- Desktop keeps the procedure list and selected detail side by side.
- Tablet and mobile show the selected procedure in an `EntitySelector`; the full procedure list opens in a drawer.
- Add focused sections: Summary, Governance and Systems.
- Use a sticky action dock with Open Canvas as the primary action and Resident Experience as the secondary action.
- Move status change and delete into a restrained overflow menu.
- Use a full-screen mobile sheet for Add procedure.
- Keep the selected procedure and section in the URL.

## 6. Resident Experience editor

### Current issue

The editor is a single long sheet containing presentation, intent examples, exclusions, every question and completion content. Publish and preview are fixed at the bottom, but the form itself is difficult to understand or review on a phone.

### Target experience

Use a mobile step flow:

1. Presentation;
2. Questions;
3. Completion;
4. Review and publish.

- Show questions as collapsible cards with label, semantic key, stage and required state.
- Edit one question in a focused full-screen sub-sheet.
- Keep Preview and Publish in the safe-area action dock.
- Surface validation and missing fields at the step and whole-contract level.
- Preserve draft edits when moving between steps.
- On iPad and desktop, retain a wide side sheet but use the same sections and question cards.

## 7. Procedure Canvas and shared routine Canvas

### Current issue

A node graph is inherently wider than a phone. Simply shrinking the desktop Canvas would make node selection, connections, inspectors and toolbars unreliable.

### Target experience

#### iPad

- Full Canvas editing with touch pan and pinch zoom.
- Collapsible node library and inspector sheets.
- Compact bottom toolbar for undo, redo, save, zoom and view mode.
- Full-screen node configuration sheets.

#### iPhone

Default to a **Flow outline** rather than the free-form graph:

- ordered, branch-aware list of nodes;
- tap a node to inspect or edit it in a full-screen sheet;
- add nodes between steps;
- reorder where the graph semantics permit it;
- show conditions and branches as collapsible groups;
- provide a Canvas toggle for pan-and-zoom inspection.

This gives the phone a useful editing experience without pretending a complex graph is naturally a 390px interface.

## 8. XFlow

### Current issue

The execution list stacks above the selected timeline below `lg`. A user with many executions must scroll through the list to reach the selected flow. Node debugging is presented through a generic drawer.

### Target experience

- Desktop retains list and timeline side by side.
- Tablet and mobile use an execution selector and drawer.
- The selected execution ID is represented in the URL.
- Show a compact execution summary with status, case reference, procedure and time.
- Keep the vertical timeline as the primary mobile visualisation.
- Make node debug full-screen on mobile with Summary, Inputs, Outputs and Audit sections.
- Add visible live-refresh state and a manual refresh action.

## 9. Outcome catalogue

### Current issue

The outcome list and detail use the same stacked master-detail problem as Procedures and XFlow. Type filters wrap and the selected state is not URL-addressable.

### Target experience

- Reuse `ResponsiveMasterDetail` and `EntitySelector`.
- Make type filters horizontally scrollable on mobile.
- Preserve type, search and selected outcome in the URL.
- Add focused detail sections for Intent, Eligibility, Identity and Channels.
- Keep Open procedure as a persistent contextual action when the outcome invokes a procedure.
- Use a compact summary card for each outcome in the selector drawer.

## 10. ROI / Outcomes dashboard

### Current issue

The screen is responsive at a basic grid level, but multiple procedures produce repeated long sections, trend cards provide limited mobile context, and improvement proposals are static bullets.

### Target experience

- Add a procedure selector when more than one outcome series is available.
- Use a concise top summary followed by one full-width trend at a time on mobile.
- Allow switching between Autonomous resolution, SLA and Cost.
- Pair every chart with a plain-language accessible summary and current value.
- Render improvement proposals as actionable cards with source, expected impact, confidence and review state.
- Keep comparison mode available on desktop.

## 11. Case configuration

### Current issue

The case-type list stacks above a long editor. Creation, draft actions, properties, status models and transitions are displayed on one page. Save, Review and Publish remain at the top.

### Target experience

- Reuse the Train master-detail pattern for case-type selection.
- Use a mobile step flow:
  1. Basics;
  2. Properties;
  3. Statuses and transitions;
  4. SLA and deadlines;
  5. Permissions and AI use;
  6. Review and publish.
- Add and edit a property in a full-screen sheet.
- Use property summary cards rather than a dense pseudo-table.
- Keep Save draft, Send for review and Publish in a context-sensitive sticky action dock.
- Show change impact before review and publication, with clear consequences for open cases and live procedures.
- Preserve the selected case type and step in the URL.

## 12. Assurance

### Current issue

The scenario-by-gate matrix is a full-width table without a responsive wrapper or alternative mobile representation.

### Target experience

- Desktop retains the matrix.
- iPad can use the matrix with a sticky scenario column and controlled horizontal scrolling.
- Mobile uses scenario cards with pass, warning and failure totals; expand a scenario to see each gate.
- Keep Run all scenarios in a sticky action dock.
- Surface failing and warning scenarios first.

## 13. Releases

### Current issue

Release metadata, changes, status and promote or rollback actions share one header. Gate details follow below, producing a dense mobile card.

### Target experience

- Use a release selector or accordion by procedure and version.
- Prioritise release status and blocking gate.
- Put Promote or Rollback in a sticky contextual action dock.
- Require a confirmation sheet that explains affected channels and rollback target.
- Render gates as a vertical checklist on mobile and a horizontal summary on desktop.

## 14. Execution detail

### Current issue

The screen is a smaller version of the caseworker problem: decision, trace, SLA and evidence are all rendered consecutively. The human decision panel can scroll away.

### Target experience

- Use focused sections: Decision, Trace, Context and Evidence.
- Open on Decision when human input is required.
- Keep decision actions sticky.
- Keep SLA and statutory deadline visible in the compact execution summary.
- Link to full XFlow without losing the return path.

## 15. Test, Deploy, Understand, Monitor and Flow store

Before responsive implementation, decide which routes remain canonical.

Recommended consolidation:

- **Assurance** becomes the main testing and release-readiness surface. Valuable Preview, Batch, Edge-case and Dry-run functions from Test should move into Assurance rather than maintaining two testing products.
- **Releases** becomes the canonical deployment surface. Deploy should redirect to Releases after any unique channel-management capability is moved.
- **ROI / Outcomes** becomes the canonical performance surface. Useful monitors and scorecards from Understand should become sections within Outcomes or an explicit Quality view.
- **XFlow** remains the execution-observability surface. Monitor retains governed improvement proposals only if it becomes a distinct product capability; otherwise its content moves into Outcomes.
- **Procedures** becomes the canonical procedure management surface. Flow store remains only as a template gallery reachable from Add procedure, not a competing top-level page.

Until consolidation is complete, every retained route must at least use the shared responsive page header, action dock, safe spacing, mobile tabs and record cards.

## 16. Connectors catalogue

### Current issue

- Status tabs can become cramped on mobile.
- The three hero statistics are forced into three narrow columns.
- Category filtering disappears entirely when the desktop sidebar is hidden.
- Available currently includes connected connectors, which makes the status language ambiguous.
- Several bespoke inline SVG icons duplicate the Lucide visual system.

### Target experience

#### Information architecture

Use status views with unambiguous meaning:

1. All;
2. Connected;
3. Available to connect;
4. Coming soon.

Treat Essentials as a filter, not a status.

#### Mobile

- Compact header and summary; reduce the large hero footprint.
- Show connector counts as a two-column metric grid or compact strip.
- Sticky search and Filter action.
- Filter sheet containing categories, Essentials and capability filters.
- Display active filter chips and result count above the catalogue.
- One-column connector cards with logo, concise capability description, connection state and clear tap target.
- Add organisation-level bottom navigation.

#### iPad and desktop

- Tablet uses a horizontal category/filter bar or filter sheet.
- Desktop retains the category sidebar.
- Use Lucide icons rather than bespoke paths wherever a suitable icon exists.
- Store filter state in the URL.

## 17. Connector detail and setup

### Current issue

The detail page combines overview content, credential setup, status, ontology and audit. The header can become cramped, tab labels are desktop-oriented, long field values truncate, and connection forms are not a guided mobile workflow.

### Target information architecture

1. Overview;
2. Setup;
3. Data and ontology;
4. Governance and audit.

### Mobile

- Stack connector identity, status and authentication information.
- Use a sticky segmented section control with short labels.
- Keep Connect, Test connection, Save and Disconnect actions in a safe-area action dock when relevant.
- Present credential setup as guided steps: environment, credentials, scopes, webhook, validation.
- Never redisplay stored secrets.
- Stack field labels and long values; provide copy actions without truncating the underlying content.
- Clearly distinguish `available`, `configured`, `connected`, `credential error` and `coming soon`.
- Show which services and procedures currently use the connector.

### iPad and desktop

- Retain a two-column Overview and Setup layout where helpful.
- Keep Ontology separate from practical connection setup.
- Add connection health, last validation and recent failures to the status panel.

## Visual and content standards

- Use Playfair only for page-level editorial titles where already established; operational records and editors use the sans-serif hierarchy.
- Cards use the same border, radius and shadow system introduced in Services and Train.
- Avoid multiple pastel badge colours within one card.
- Status labels use consistent text and icon semantics.
- Metadata is grouped into short labelled rows or definition lists.
- Empty states explain both the current state and the next useful action.
- Error states retain the user’s context and provide a retry or recovery path.

## Accessibility

- WCAG 2.2 AA target.
- Minimum 44px touch targets.
- No page-level horizontal scrolling from 320px upward.
- Deliberate horizontal scrolling is permitted only inside labelled controls such as filter chips or the iPad assurance matrix.
- Keyboard-operable drawers, selectors, tabs, sheets and dialogs.
- Visible focus states.
- Colour is never the only status signal.
- Charts include accessible summaries.
- Reduced-motion settings continue to be honoured.
- Sticky action docks do not obscure content or browser safe areas.

## Implementation sequence

### PR 1: Responsive foundations and organisation navigation

- organisation-level mobile bottom navigation;
- shared master-detail, selector, filter, segmented-control and action-dock components;
- URL-state helpers;
- shared mobile loading, error and empty states;
- visual regression harness at target viewport widths.

### PR 2: Services landing and Overview

- Services landing page;
- service Overview;
- execution and attention rows;
- quick actions and metric composition.

### PR 3: Cases and casework

- Cases list;
- Case detail;
- Execution detail;
- readable policy and evidence context;
- sticky human-decision workflow.

### PR 4: Procedures and service design

- Procedures master-detail;
- Resident Experience step flow;
- Outcome catalogue;
- Case configuration step flow.

### PR 5: Connectors

- Connectors catalogue filters and mobile navigation;
- connector detail information architecture;
- credential setup workflow;
- service and procedure usage visibility.

### PR 6: XFlow, Assurance, Releases and ROI

- XFlow selector and node inspector;
- mobile assurance scenario cards;
- release workflow;
- ROI procedure and metric selectors;
- improvement proposal cards.

### PR 7: Canvas and route consolidation

- iPad Canvas controls;
- iPhone Flow outline;
- shared routine Canvas;
- consolidate or redirect duplicate Test, Deploy, Understand, Monitor and Flow store routes.

Each implementation PR should remain independently deployable and should not combine schema changes with broad UI work unless the UI genuinely requires new persisted state.

## QA matrix

Test every affected route at:

- 320 × 568;
- 390 × 844;
- 430 × 932;
- 768 × 1024;
- 1024 × 768;
- 1180 × 820;
- 1440 × 900.

For each width verify:

- no page-level horizontal overflow;
- no overlapping or clipped labels;
- primary actions remain reachable;
- bottom navigation and sticky actions do not overlap;
- drawers and sheets respect safe areas;
- selected entity, tab and filters survive refresh and back navigation;
- keyboard and screen-reader semantics remain correct;
- empty, loading, error and populated states all recompose correctly.

## Acceptance criteria

- Services and Connectors have persistent, useful mobile navigation.
- Every primary service workspace screen is fully usable at 390px.
- No master-detail page forces the user to scroll through the full master list to reach the selected detail.
- Category filtering is available on mobile Connectors.
- Case and execution decisions remain visible and actionable while reviewing context.
- Procedure, Resident Experience and Case configuration edits have mobile step flows with persistent draft state.
- XFlow has a focused execution selector and full-screen mobile node inspection.
- Assurance does not require a desktop-width table on iPhone.
- Canvas provides an intentional iPhone Flow outline and a touch-optimised iPad editor.
- Duplicate legacy routes are consolidated or explicitly retained before receiving separate responsive implementations.
- Existing service, case, procedure, policy, connector and runtime behaviour is preserved.

## Out of scope

- Rewriting the underlying service, case, procedure, connector or policy data models;
- replacing illustrative datasets with production analytics;
- adding new connector backends solely for the responsive redesign;
- changing policy or decision semantics;
- native mobile applications.
