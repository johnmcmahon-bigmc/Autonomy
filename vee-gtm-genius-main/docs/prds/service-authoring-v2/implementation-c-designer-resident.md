# Service Authoring v2 implementation C — Service Designer + Resident Experience

Implements delivery slice C from the Service Authoring v2 PRD suite.

## Delivered

- Makes the six canonical Service Designer sections the primary business-facing design surface.
- Moves generation provenance into a `Why this design?` disclosure instead of the primary scroll.
- Keeps accountable organisational decisions inside Service Designer.
- Makes Resident Experience a first-class authoring tab backed by the existing Procedure resident-experience draft/contract model.
- Adds ordered journey editing, acquisition-method editing, review echo/redaction controls, add/remove/reorder controls and Procedure semantic-key visibility.
- Adds a persistent Submission data view with one row per semantic output, source, Procedure input, availability and readiness.
- Treats missing required acquisition paths, missing connector capability for retrieval and resident requests for operational-only values as publication blockers.
- Regeneration is shown as a comparison before the user chooses whether to adopt the generated suggestion.
- Existing Procedure-contract conditions are preserved rather than rewritten as free text.

## Deployment

Frontend only. This slice reuses the existing Resident Experience RPCs and `design-resident-experience` function without modifying them, so it introduces no new migration or edge-function redeploy.
