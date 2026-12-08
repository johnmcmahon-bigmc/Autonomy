# PRD Suite: Design Elevation — Made Tech Green, Next-Gen Agentic UI

## Product statement

> **Made Tech Autonomy should look like the most considered piece of software a
> council has ever used.** A calm, confident, green-anchored interface where
> colour always means something, every screen is assembled from the same small
> kit, the canvas feels alive, and the agent's work is visible, legible and
> trustworthy. Linear's restraint, Apple's finish, GOV.UK's clarity — wearing
> Made Tech's colours.

## Why now (the honest diagnosis)

The information architecture is right; the finish is not. Measured, not
felt: **~216 raw hex values** hard-coded across the Public Services pages
(`#0F766E` alone appears 115×), **five per-area accent hues** injected via
inline `style=`, **four separately hand-built tab bars**, sub-12px text in
violation of the repo's own `DESIGN_SYSTEM.md`, and a glass/gradient/aurora
mix competing with flat cards. The app has a design system; the new surfaces
bypassed it. This suite consolidates and enforces — it is not a rebrand of the
IA and not a rebuild.

## Design principles (apply to every PRD below)

1. **Green is the brand; colour is information.** One green ramp carries
   identity and primary action. Everything else is neutral. Red/amber appear
   only as status. No decorative colour.
2. **Nothing is decided locally.** Screens are assembled from the kit;
   pages own layout and data, never styling decisions.
3. **Calm surfaces, one hero moment.** Flat panels, hairline borders,
   whitespace over boxes. Depth and glow are budgeted to a single flagship
   surface: the canvas.
4. **The agent is visible.** An agentic platform shows its work — presence,
   progress, provenance — as first-class UI, not toasts.
5. **If it isn't enforced, it will regress.** Every rule in this suite lands
   with a lint rule, a token, or a screenshot test.

---

# PRD V0: Brand Foundation — the Made Tech Green System

## Objective
Define the single colour system the entire product draws from, anchored on
Made Tech green, replacing the current teal-ish greens and the five-accent
rainbow.

## Current state
PS mode uses `#0F766E`/`#065F46` ad hoc; service areas each carry their own
accent (violet, blue, amber, red, teal); GTM mode is violet. No dark-surface
story for PS mode.

## Requirements
- **One green ramp, 10 steps** (`green-50 … green-900`), generated from the
  official Made Tech brand green (take the hex from Made Tech's brand
  guidelines; do not eyeball it). Mid-steps for fills, dark steps for text on
  light, bright step for dark-mode accent.
- **Neutral ramp** (warm grey, 10 steps) for ink, borders, surfaces.
- **Status palette** (reserved): success = green step distinct from brand
  usage context, warning amber, critical red — always paired with icon +
  label, never colour-alone.
- **Kill the per-area rainbow.** Service areas are identified by icon + a
  6px dot in `green-600`, not by five hues. One accent to rule the mode.
- **Two modes:** light (default, near-white warm surface) and dark
  (near-black green-tinted surface) — both specified now even if dark ships
  later (PRD V9).
- Express everything as CSS variables + Tailwind tokens (`mt-green-600`,
  `mt-ink`, `mt-surface`, `mt-border`…). The GTM violet system remains for GTM
  mode; tokens are mode-scoped via the existing `data-mode` attribute.

## Acceptance criteria
- No component references a green/teal hex directly; all go through tokens.
- Service-area screens are visually identical except for icon + name.
- The palette passes the dataviz validator (CVD separation, contrast) for the
  chart contexts it feeds.

---

# PRD V1: Token Enforcement — make regression impossible

## Objective
Turn the token system from convention into law.

## Requirements
- Extend the existing ESLint DS rules: **ban raw hex in `className` and in
  `style` props** across `src/pages/publicServices/**` and the conversation
  canvas components (allowlist: token definition files only).
- Ban `text-white`, Tailwind default colour scales, off-ladder radii and
  sub-12px sizes in the same scope (rules exist; extend scope + close the
  inline-`style` loophole, which is how the 216 hexes got in).
- One-time sweep: mechanical replacement of the current hexes with tokens.
- CI treats these as errors, not warnings.

## Acceptance criteria
- `grep -roE "#[0-9A-Fa-f]{6}" src/pages/publicServices | wc -l` → **0**.
- A PR introducing an inline hex fails CI.

---

# PRD V2: The Kit — eight primitives, built once

## Objective
Replace per-page styling decisions with a small assembly kit.

## The kit
| Primitive | Replaces (today) |
|---|---|
| `PageHeader` | Hand-rolled title/description/action rows on every page |
| `SubTabs` | 4 separate tab-bar implementations (Train, Test, Settings, Understand) |
| `StatTile` | 3 stat-card variants (Home, Overview, Understand) |
| `ListDetail` | 4 copies of the 280px list + detail pattern (policies, connectors, procedures, ontology) |
| `SectionCard` | Ad-hoc `Card` + header combos |
| `EmptyState` | 5 hand-built dashed-border empties |
| `Chip` / `StatusChip` | Inline-styled pills everywhere |
| `KeyValueRow` | Ad-hoc `dl`/flex rows in detail panes |

## Requirements
- Each primitive owns its spacing, type, tokens and states; accepts data and
  slots only — **no `className` passthrough for colour or spacing**.
- Storybook-style gallery page (`/design/kit`, dev-only) showing every
  primitive in every state, as the living reference.
- Migrate all Public Services pages to the kit; delete the local copies.

## Acceptance criteria
- Zero hand-built tab bars, stat tiles, or list-detail layouts remain in
  `src/pages/publicServices`.
- A new page can be assembled kit-only, with no new CSS.

---

# PRD V3: Type & Rhythm

## Objective
One typographic voice, one spatial grid.

## Requirements
- **Five-step type ramp** only: display (28/34 semibold), title (20/28
  semibold), body (14/22), secondary (13/20), micro-label (11/16 uppercase
  tracking-wide — the *only* sub-12px survivor, and only inside kit
  components).
- **4px spatial grid**; component paddings from {8, 12, 16, 20, 24}; page
  gutters and max-width identical on every screen.
- `tabular-nums` on every numeral that can change (stats, counts, SLAs).
- Kill `text-[9px]`/`text-[10px]`/`text-[11px]` outside the micro-label kit
  component (lint-enforced via PRD V1).

## Acceptance criteria
- Any two screens screenshot-overlaid show headers, gutters and card paddings
  aligned to the pixel.

---

# PRD V4: Chrome — the workspace shell

## Objective
Make the frame feel engineered: quieter, denser, more precise.

## Requirements
- Single top bar: org mark, breadcrumb, area nav, mode toggle — one row, one
  height, hairline bottom border. Remove the stacked banner+header+subnav
  triple; demo status becomes a small chip in the bar, not a full-width
  banner.
- Left-align the eight-area nav as compact text tabs with a 2px active
  underline in green (Linear pattern), replacing pill-fills.
- One background: flat `mt-surface`. Remove the aurora/gradient layers from
  PS mode; they read as noise behind data.
- Consistent focus rings (2px green, offset 2) everywhere, keyboard-visible.

## Acceptance criteria
- The shell renders in ≤ 96px of vertical chrome above the content.
- Every interactive element shows the same focus treatment.

---

# PRD V5: The Canvas — the flagship surface

## Objective
Spend the entire "wow" budget in one place: the procedure canvas should look
like the best agentic canvas in the industry.

## Requirements
- **Node redesign on one template:** 8px radius, flat `mt-surface-raised`
  fill, hairline border, 24px icon plate tinted by *function* (read / think /
  gate / write / converse) from a restrained functional palette derived from
  the green + neutral ramps — not seven arbitrary hues. Selected = 2px green
  ring. Title 13px semibold, meta 11px micro-label.
- **Edges:** 1.5px neutral curves; *active/flow* edges animate a subtle green
  dash-drift; the sync→async handoff keeps its dashed identity but in the
  green token.
- **Conversation lane container:** a named, softly-tinted region ("Front
  door") grouping the conversation nodes, replacing implicit positioning.
- **Node states as first-class visuals:** idle / running (soft pulse on the
  icon plate) / succeeded (check tick-in) / blocked-by-policy (amber gate
  glyph) / failed (red). This is where "agentic" becomes visible.
- Grid dots fade out at low zoom; minimap adopts the same functional tints.

## Acceptance criteria
- A screenshot of the Damp & Mould canvas is presentation-grade with no
  retouching.
- Every node type renders from one shared node shell component.

---

# PRD V6: Agentic Signature Moments

## Objective
The interactions that make it feel next-gen rather than a CRUD app.

## Requirements
- **⌘K command palette** across the workspace: jump to any area/procedure/
  policy/connector; verbs ("Run test suite", "Open changelog") — the Linear
  muscle memory.
- **Agent presence strip** on Overview: a live-feeling feed of what the agent
  did ("raised work order WO-4821 · 2m ago · view audit"), streaming in with
  a subtle entrance. This is Monitor's data, surfaced ambiently.
- **Streaming responses** in Test/preview: token-streamed answer with a
  thinking shimmer, then the provenance row ("grounded in: Damp & Mould
  Policy 2025 §4") — provenance as UI, not footnote.
- **Live status chips**: statutory clocks tick, rollout bars animate on
  change, monitor counts pulse once when they increment.
- **Inline diff viewer** for Monitor proposals (side-by-side, green/red
  tinted) replacing the before/after boxes.

## Acceptance criteria
- ⌘K reaches any entity in ≤ 2 keystrokes + selection.
- A stakeholder watching the Test preview can point at where the answer's
  knowledge came from.

---

# PRD V7: Motion System

## Objective
One physics, everywhere.

## Requirements
- Tokenised durations/easings: `fast` 120ms, `base` 180ms, `slow` 260ms; one
  ease-out curve. Enter = fade + 4px rise; exit = fade only.
- List items stagger by 20ms capped at 8; tab panes cross-fade (no slide).
- Canvas node running-pulse and edge dash-drift use the same curve family.
- `prefers-reduced-motion` collapses everything to opacity.
- Implemented as shared variants/classes; ad-hoc `transition-all` is linted.

## Acceptance criteria
- No component defines a bespoke duration/easing outside tokens.

---

# PRD V8: Data & Visualisation Language

## Objective
Understand/Publish read as instrumentation, not decoration.

## Requirements
- Hero-number stat tiles (per the dataviz method): value in display type,
  trend as icon+delta in status colour, label in secondary ink.
- Bars: single green sequential ramp; 4px rounded data-ends; hairline grid;
  direct labels over legends where ≤ 3 series.
- Status (Healthy/Watch/Action) uses the reserved status palette with icon +
  label — never colour-alone (WCAG + CVD).
- Rollout/scorecard/monitor visuals rebuilt on these primitives.

## Acceptance criteria
- Palette passes `validate_palette.js` for light and dark surfaces.
- No chart or meter uses a colour outside the ramps.

---

# PRD V9: Dark Mode

## Objective
The demo-day surface: Made Tech green on near-black is the "next-gen" shot.

## Requirements
- Dark surfaces from the neutral ramp (green-tinted near-black), raised
  surfaces one step up; bright green accent step selected for dark contrast.
- Every kit primitive and canvas node ships both modes from the same tokens
  (no `dark:` sprinkled in pages — tokens flip, components follow).
- Charts re-validated against the dark surface.

## Acceptance criteria
- Mode toggle flips the entire PS workspace with zero unreadable text
  (automated contrast check over the screenshot suite).

---

# PRD V10: Accessibility & Public-Sector Credibility

## Objective
Practise what the product preaches — it sells WCAG 2.2 AA policies; it must
pass them.

## Requirements
- AA contrast across both modes (automated in CI via the screenshot suite).
- Full keyboard paths: tabs, list-detail, canvas node selection, ⌘K.
- Visible focus everywhere (PRD V4); touch targets ≥ 40px on mobile web.
- Screen-reader labels on canvas nodes ("Policy gate, Awaab's Law, status:
  allow") and live-region announcements for streaming states.

## Acceptance criteria
- axe-core clean on the ten key screens; keyboard-only walkthrough of the
  end-to-end setup path succeeds.

---

# PRD V11: Voice & Microcopy

## Objective
One calm, public-sector-grade voice.

## Requirements
- Sentence case everywhere (headings, buttons, tabs). Verbs on buttons.
- No exclamation marks, no marketing adjectives in-product.
- Empty states: what this is → what to do next → one action.
- A `COPY.md` mini-style-guide; strings for kit components centralised.

## Acceptance criteria
- Copy sweep of the workspace signed off against `COPY.md`.

---

# PRD V12: Design Governance — keep it fixed

## Objective
Make quality the default output, not a periodic cleanup.

## Requirements
- CI: PRD V1 lint rules + Playwright screenshot suite over the ten key
  screens (light + dark), diffed on every PR.
- `/design/kit` gallery is the acceptance reference; changes to primitives
  require updating it in the same PR.
- Figma library generated from the tokens + kit (one-way, code is source of
  truth) so sales/design decks stay on-brand.
- PR checklist line: "assembled from kit / no local styling decisions".

## Acceptance criteria
- A deliberately off-system PR (raw hex, bespoke tab bar) fails CI on both
  lint and screenshot diff.

---

# Delivery sequencing

**Wave 1 — Foundation (the visible transformation), ~1 week**
V0 tokens → V1 enforcement → V2 kit → V3 type/rhythm, swept across the
Public Services workspace. This alone removes the "vibe-coded" reading.

**Wave 2 — Flagship & feel, ~1 week**
V4 chrome → V5 canvas → V7 motion. The canvas becomes the demo centrepiece.

**Wave 3 — Next-gen & credibility**
V6 agentic moments → V8 dataviz → V9 dark mode → V10 accessibility →
V11 voice → V12 governance. Dark-mode canvas + agent presence strip is the
"next-gen agentic platform" screenshot.

## Critical design decisions (do-not-relitigate list)
1. One green; the per-area rainbow dies. Identity via icon + name only.
2. Depth/glow budget spent on the canvas only; everything else is flat.
3. Components own styling; pages own data. No `className` colour passthrough.
4. Code is the source of truth; Figma mirrors it.
5. Dark mode is designed from the tokens now, even if shipped in Wave 3.
6. Every rule ships with its enforcement (lint/test), or it doesn't ship.

## Open input needed from Made Tech
- The official brand green hex (and any secondary palette) from the brand
  guidelines — V0 generates the ramps from it rather than approximating.
- Logo/wordmark assets for the workspace chrome (SVG).
- Confirmation whether GTM mode keeps violet (assumed yes; tokens are
  mode-scoped).
