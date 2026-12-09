# PRD: Responsive Knowledge Sources and Policy Pack Workspace

## Objective

Make the Autonomy application shell and Train → Policies workspace work exceptionally well across desktop, iPad and iPhone without maintaining separate pages.

The interface must recompose by width rather than shrink the desktop screen.

## Experience principles

- Desktop supports oversight, comparison and contextual editing.
- Tablet supports focused administration with compact navigation and sheets.
- Mobile supports review, approval and small edits through a single-column task flow.
- AI should reduce workload: accept high-confidence recommendations together, then review exceptions.
- Badges are reserved for status and risk. Confidence, ownership and decision metadata use restrained text and icons.
- One Lucide icon family and one Made Tech evergreen/mint colour system are used throughout.
- No primary action depends on hover.

## Responsive composition

| Width | Composition |
|---|---|
| `<768px` | Sticky mobile header, five-item bottom navigation, dedicated policy-pack selector, Sources/Blueprint/Controls segmented views, full-screen control editor |
| `768–1023px` | Sticky compact header, horizontally scrollable workspace navigation, single policy workspace, side sheets |
| `1024–1279px` | Desktop app rails, policy-pack selector rather than permanent pack pane, single focused policy workspace |
| `≥1280px` | App rail, service sidebar, policy-pack pane and selected pack visible together |

## Policy workspace

1. Pack identity and Publish remain prominent.
2. Governed sources use a grouped list with one status label and a contextual detail sheet.
3. AI service blueprint uses metric tiles rather than decorative badges.
4. Recommended controls can be accepted in bulk; exceptions remain individually reviewable.
5. Approved controls use compact summaries and contextual editing.
6. Mobile control editing is divided into Rule, Applies when, Decision, Governance and Sources.

## Navigation

- Desktop retains the global rail and service sidebar.
- Tablet uses a compact top header, drawer and horizontal service navigation.
- Mobile uses Overview, Cases, Procedures, Train and More as bottom navigation.
- The same routes and underlying data are used at every width.

## Accessibility

- WCAG 2.2 AA target.
- Minimum 44px touch targets.
- Keyboard-operable navigation, tabs, sheets and forms.
- Visible focus states.
- Colour is never the only status signal.
- Reduced-motion preferences are respected by existing motion tokens.

## Acceptance criteria

- No horizontal page scrolling from 320px upward.
- The app shell no longer reserves desktop rail space on tablet or mobile.
- Policy packs remain switchable at every breakpoint.
- Sources, Blueprint and Controls are separate focused views below 1280px.
- Desktop shows the pack list and selected pack together at 1280px and above.
- Publish is reachable without returning to the top of a long mobile page.
- Source removal and control actions are accessible without hover.
- The control editor is full-screen and step-based on mobile.
- Existing source, analysis, proposal, control and publishing behaviour remains intact.
