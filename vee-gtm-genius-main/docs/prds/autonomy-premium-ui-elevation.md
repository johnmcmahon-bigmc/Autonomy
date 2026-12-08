# Autonomy Premium UI Elevation

**Reference direction:** selected Visual 3, premium native-product aesthetic  
**Scope:** Autonomy mobile, tablet and desktop  
**Status:** implementation programme

## Product outcome

Autonomy should feel like one deliberately designed public-service product rather than a collection of independently styled functional modules.

The visual system must provide:

- a clear object, state and next-action hierarchy;
- premium but restrained deep-teal and green surfaces;
- warm off-white application backgrounds;
- stronger typography and spacing;
- fewer nested white cards;
- explicit editable-input styling;
- mobile-native composition rather than compressed desktop layouts;
- progressive disclosure for technical and governance detail.

## Non-negotiable principles

1. Every screen has one dominant next action.
2. Cards are used only where containment adds meaning.
3. Status, readiness and blockers are visually distinct.
4. Ordinary navigation and buttons are not rendered as pills.
5. Playfair is reserved for selected page and object titles; Poppins remains the operational UI typeface.
6. Deep-green hero treatment is an object-summary pattern, not a universal page background.
7. All editable controls have visible borders, labels and focus states.
8. Mobile uses single-column hierarchy, safe-area spacing and 44px minimum touch targets.
9. The premium treatment must meet WCAG 2.2 AA and respect reduced-motion settings.
10. Advanced functionality remains available through progressive disclosure.

## Foundation tokens

The implementation defines canonical Autonomy tokens for:

- ink, muted ink and subtle metadata;
- canvas, standard surface and muted surface;
- deep and deeper teal hero surfaces;
- primary green and brighter action green;
- borders and stronger input borders;
- warning and warning surfaces;
- control, card and hero radii;
- interactive, floating and hero elevation.

## Component architecture

The first reusable primitives are:

- `PremiumSurface`;
- `PremiumIconTile`;
- `ServiceStatus`;
- `ServiceMetric`;
- `ServiceAction`;
- `ReadinessProgress`.

These provide a consistent foundation for Service cards, setup workspaces, core authoring views and future Canvas configuration surfaces.

## Delivery sequence

1. Premium design tokens and primitives.
2. Service Area and Service Overview redesign.
3. Mobile shell and navigation refinement.
4. Guided setup, Policy, Systems, Procedures and Resident Experience adoption.
5. Canvas nodes, toolbars and configuration-modal adoption.
6. Cases, Test and Publish, Assurance and administrative views.
7. visual-regression and accessibility audit; removal of legacy treatments.

## Acceptance criteria

- selected Visual 3 hierarchy and polish are recognisable without copying it screen by screen;
- each primary screen exposes one dominant action;
- Service setup is no longer an undifferentiated grid of equal actions;
- mobile cards and navigation no longer resemble compressed desktop UI;
- colour, radius, elevation and icon treatments use documented primitives;
- inputs are unmistakably editable;
- existing functionality and advanced configuration remain accessible;
- primary screens pass responsive and accessibility review.
