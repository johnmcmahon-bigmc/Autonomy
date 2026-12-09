# PRD: Service Screen Design Framework

## Status
Proposed

## Priority
P0

## Product area
Autonomy · Service Builder

## Purpose
Create one consistent, high-contrast visual framework across every child screen within a Service workspace:

- Overview
- Policy & evidence
- Systems
- Service plan
- Decisions
- Build & test
- Service creation dialog

The change must improve clarity, contrast, hierarchy and component consistency without changing the approved title font, logos, primary button family, navigation model or core Canvas design.

## Problem
The Service cards and Build and publish actions now establish a modern, robust design language. The child Service screens do not yet meet the same standard. Their content is functionally correct but visually weak:

- low-contrast text and surfaces blend together;
- cards and nested sections are insufficiently delineated;
- headings, explanatory copy and data often carry similar visual weight;
- muted backgrounds are too close to the page background;
- empty, ready, warning and review states are not always distinct;
- channels are represented as text-only chips rather than recognisable interaction modes;
- spacing, borders and elevation vary between screens.

This increases cognitive load and makes the Service Builder feel less mature than the Service overview that launches it.

## Product principle

> Every child Service screen should feel like part of one governed workspace: crisp, legible, structured and action-oriented.

The framework should reveal complexity progressively rather than flattening every item into the same visual treatment.

## Non-goals

This PRD does not:

- change Playfair Display page titles or the existing typography architecture;
- change approved Camden, Made Tech or connector logos;
- replace the approved Button component or introduce a new button family;
- redesign the Procedure Canvas;
- alter Service Builder information architecture or tab names;
- change service-generation, connector, access-policy or runtime behaviour;
- require database migrations or Edge Functions.

## Design principles

### 1. Clarity
Information must be easy to find, scan and act on. Every screen needs a clear page purpose, obvious section hierarchy and a discernible next action.

### 2. Contrast
Use white primary surfaces, stronger borders, darker supporting text and restrained tinted backgrounds. A user must be able to distinguish the page, a section card, a nested item and a status without studying the screen.

### 3. Consistency
The same content type must use the same component pattern across screens. Introductory cards, list rows, metric blocks, status states and empty states should not be independently restyled by each feature.

### 4. Progressive disclosure
Show the service-level summary and material decisions first. Connector detail, provenance, technical metadata and longer explanations should remain available without dominating the default view.

### 5. Channel-aware interaction
Channels must be represented by recognisable icons and labels. Web, WhatsApp, SMS, Email and Assisted service should look like distinct interaction modes rather than generic tags.

## Standard page anatomy

Each Service child screen should use the following structure where applicable:

1. Existing Service header and approved logo treatment
2. Existing horizontal Service tabs
3. High-contrast introductory or summary card
4. Clearly separated content sections
5. Contextual action area
6. Explicit state and feedback treatment

The framework must remain responsive. On mobile, horizontal tabs may scroll and multi-column sections collapse into a clear single-column reading order.

## Visual framework

### Surfaces

#### Primary section surface
- pure or near-white background;
- 1px strong neutral/green-grey border;
- 16–20px radius using existing design tokens;
- restrained elevation;
- minimum 20px desktop padding and 16px mobile padding.

#### Nested content surface
- visibly tinted neutral or pale mint background;
- defined inset border;
- 10–12px radius;
- never rely on background colour alone to communicate grouping.

#### Interactive row
- white background;
- clear border;
- consistent minimum height;
- hover/focus state with stronger border and subtle tinted background;
- chevron only where the complete row navigates.

### Typography

Retain the current title font and font hierarchy. Improve legibility by:

- keeping headings in the existing dark ink colour;
- darkening supporting copy compared with the current washed-out muted treatment;
- using uppercase micro-labels sparingly for metadata and provenance only;
- avoiding large blocks of low-contrast body copy.

### Dividers

- use full section dividers between major groups;
- use inset dividers for rows within cards;
- do not combine a tinted background, weak border and shadowless surface where all boundaries become ambiguous.

### Status

Use consistent language and presentation for:

- Ready / Linked / Complete
- In progress / Needs review
- Missing / Blocked
- Draft / To do
- Connected / Included / Available

Status colour is supplementary. Every status must include a text label and, where appropriate, an icon.

### Icons

- retain the approved icon and logo assets;
- use pastel teal icon containers consistently for feature concepts;
- connector cards use their actual connector logos;
- do not substitute branding assets with generic Lucide icons;
- ordinary functional controls may continue to use the existing icon library.

## Shared component requirements

Introduce reusable Service-level presentation primitives rather than duplicating long Tailwind class strings.

### ServiceSection
A standard high-contrast section card with optional icon, title, description and action.

### ServiceInset
A visually distinct nested area for supporting information, instructions or generated detail.

### ServiceStatusRow
A consistent interactive or informational row with status icon, title, description, badge and optional chevron.

### ServiceMetricGrid
A responsive metric treatment that preserves hierarchy and dividers on desktop and mobile.

### ServiceEmptyState
A standard empty, blocked or failed state with clear reason and corrective action.

### ServiceChannelSelector
A reusable accessible channel selector supporting:

- Web
- WhatsApp
- SMS
- Email
- Assisted service

Each channel displays a recognisable icon, label, selected state and keyboard-visible focus state. It supports single or multiple selection and may be used in creation, configuration, testing and publication screens.

## Screen-specific requirements

### Overview
- Strengthen the introductory design card and setup blocks.
- Make the distinction between prerequisites, local instructions and generated outputs obvious.
- Maintain existing Service plan generation behaviour.
- Do not alter the approved Service title treatment or header branding.

### Policy & evidence
- Present governing material as clearly separated rows or cards.
- Make linked, indexed, not linked, stale and failed states visually distinct.
- Use a strong empty state with an explicit Add document action.
- Preserve current linking and unlinking behaviour.

### Systems
- Retain connector logos.
- Keep Autonomy included by default.
- Keep connected systems ordered before available connectors.
- Improve separation between system identity, capability summary, connection state and action.
- Distinguish selected for this Service from connected for the organisation.

### Service plan
- Make the plan summary the dominant content block.
- Separate stages, information, timers, system use, evidence, human review, interactions and authentication into consistent sections.
- Preserve generate/regenerate behaviour and underlying plan data.

### Decisions
- Separate unresolved decisions from the no-action-required state.
- Emphasise question, recommendation, rationale, confidence and the deterministic human decision.
- Keep governance actions clear without introducing a new button family.

### Build & test
- Use consistent numbered stage cards.
- Clearly distinguish complete, ready, blocked and future steps.
- Preserve Canvas as authoritative.
- Keep the existing navigation and build actions.
- Use the shared channel treatment in any channel testing or publication interface.

### Create Service dialog
- Retain existing field structure, title font, dialog and button components.
- Replace text-only channel chips with ServiceChannelSelector.
- Maintain the existing stored channel values and default Web selection.

## Accessibility

- Text and interactive component contrast must meet WCAG 2.2 AA.
- Status cannot be communicated by colour alone.
- Channel selection must expose selected state through `aria-pressed` or equivalent semantics.
- Focus rings must remain visible.
- Responsive reading order must follow the visual hierarchy.
- Icon-only content requires accessible labels.

## Acceptance criteria

1. All six Service workspace tabs use the same section, inset, list-row and empty-state framework.
2. White cards are clearly distinguishable from the page canvas and nested content.
3. Supporting text is visibly more legible without changing the approved typeface architecture.
4. Existing page titles, logos and primary/secondary button components are unchanged.
5. Web, WhatsApp, SMS, Email and Assisted service are shown with recognisable icons wherever channel selection is presented.
6. The Create Service dialog stores exactly the same channel values as before.
7. Systems continue to display connector-specific logos and connected systems first.
8. Mobile layouts remain usable without horizontal content overflow, apart from the intentionally scrollable tab row.
9. No business logic, routes, service-plan generation, connector metadata or runtime behaviour changes.
10. No migration or Edge Function deployment is required.

## Delivery plan

### PR 1: Framework and shared components
- add the reusable Service-level visual primitives;
- add ServiceChannelSelector;
- add framework tokens and high-contrast Service surface classes;
- include component-level tests where the repository test setup permits.

### PR 2: Apply framework across Service screens
- adopt the primitives across GuidedServiceSetupSheet child screens;
- update Create Service channel selection;
- remove screen-specific low-contrast treatments where replaced by framework classes;
- validate desktop and mobile layouts.

## QA matrix

Test at minimum:

- desktop 1440px;
- tablet 768px;
- mobile 390px;
- Service with no sources;
- Service with no external systems;
- Service with generated plan;
- failed plan generation;
- no unresolved decisions;
- multiple unresolved decisions;
- connected and unconnected connector cards;
- keyboard-only channel selection;
- reduced-motion preference.
