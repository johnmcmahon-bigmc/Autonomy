# PowerPoint Decks — User Guide

Vee can generate fully designed PowerPoint presentations from the data your
agents collect. Two parts of the product work together:

- **Settings → PowerPoint Templates** — upload and manage your `.pptx`
  template files and review how Vee has analysed each layout.
- **PowerPoint asset node** — the canvas node that triggers deck generation
  inside a STAR agent run.

---

## Part 1: PowerPoint Templates (Settings)

Navigate to **Settings → PowerPoint Templates** to manage your template
library.

### Uploading a template

Click **Upload Template**. A drawer opens with two flows:

| Flow | When to use |
|---|---|
| **New template** | First time uploading this design file |
| **New version** | Updating an existing template (e.g. refreshed branding) |

For a new template supply a name, optional description, and select your
`.pptx` file (up to 50 MB). After upload, Vee immediately parses the layout
index and queues the template for profiling.

### Template profiling

After every upload Vee profiles the template automatically. It extracts
each layout's geometry, estimates character limits, and uses Claude to
classify each layout into an archetype (cover, stat callout, two-column
compare, etc.). This takes 10–30 seconds for a typical template.

Profile statuses shown on each template row:

| Status | Meaning |
|---|---|
| **Queued** | Waiting to start |
| **Profiling…** | Analysis in progress (page auto-refreshes) |
| **Ready** | Fully analysed — v2 pipeline will use character limits |
| **Needs review** | Analysis complete; one or more layouts have low-confidence classifications and should be checked |
| **Failed** | Profiler error — template still usable via the v1 pipeline |

### Template detail page

Click any template row to open its detail page. Three sections:

#### Overview card

Shows profile status, total layout count, detected archetype count, and a
**Coverage by deck type** grid. Each deck type (Board update, QBR, etc.)
shows a fit score and the number of layout gaps — archetypes the deck type
needs but the template doesn't have. A gap doesn't block generation; Vee
substitutes the nearest available layout and notes the compromise.

#### Layout grid

Every layout in the template appears as a card with:

- **Thumbnail** — preview when available (some layouts will fall back to a generic icon)
- **Archetype badge** — the layout's purpose (e.g. `title with bullets`,
  `stat callout`, `full bleed image`)
- **Status badge** — confidence %, `Needs review`, `Override` (you've edited
  it), or `Excluded`

Filter bar at the top lets you focus on **All**, **Needs review**, or
**Excluded** layouts.

#### Layout detail panel

Click any layout card to open the detail panel on the right.

**Read-only — placeholder constraints**

| Column | What it means |
|---|---|
| Idx | Placeholder slot number inside the layout |
| Type | `body`, `title`, `image`, etc. |
| Max chars (1 line) | Text that fits without wrapping |
| Max chars (2 lines) | Text that fits with one wrap |
| Wrap risk | `low`, `medium`, or `high` — how sensitive this slot is to overflow |

These limits are estimated from each placeholder's width and font size.
The v2 pipeline enforces them as hard constraints. Estimation is roughly
80% accurate — unusual fonts or condensed layouts may still wrap, which is
why every generated deck should be opened once before being shared.

**Editable — classification overrides**

| Field | Purpose |
|---|---|
| Archetype | Override the AI-assigned layout purpose |
| Friendly label | Human-readable name shown in the layout picker |
| Use when | Prose notes on ideal use cases (fed to the planner) |
| Avoid when | Prose notes on cases this layout handles poorly |
| Fit scores | Per-deck-type sliders (0–1) controlling how often this layout is chosen for each deck type |
| Exclude | Remove this layout from all generation. A reason is required. |

Click **Save** to persist your overrides. Click **Reset to AI** to discard
all overrides and revert to the profiler's values. Overrides are permanent
until reset — they survive template re-uploads and profiler re-runs.

---

## Part 2: PowerPoint Asset Node

Add an **Asset** node to your STAR canvas and select **PowerPoint** as the
provider.

### Basic settings

| Field | Purpose |
|---|---|
| **Template** | Pick from your uploaded templates. Select a specific version if you need reproducibility, or leave on "latest" to always use the most recent upload. |
| **Prompt** | Describe what the deck should cover. Supports `{{variable}}` data pills pulled from upstream nodes (research output, CRM fields, etc.). |
| **Audience** | Who will receive the deck (e.g. "Board of Directors", "Prospect — VP Sales"). Shapes tone and density. |
| **Tone** | Presentation style (e.g. "Executive", "Technical", "Sales"). |
| **Slide range** | Minimum and maximum number of slides. The planner targets the midpoint. |

### V2 pipeline controls

These controls are only available when **Pipeline** is set to **v2**
(the default).

#### Pipeline toggle

| Option | Behaviour |
|---|---|
| **v2** (default) | Profile-aware generation: enforces character limits and plans a narrative arc. Falls back to v1 automatically if the template hasn't been profiled yet. |
| **v1** | Legacy single-pass generation. Faster but no character limit enforcement. Use this only if the v2 output is unexpected. |

#### Deck type

Tells the planner what kind of presentation this is. Affects layout
selection priorities and narrative structure.

| Deck type | Optimised for |
|---|---|
| General | Flexible — no specific structural assumptions |
| Board update | Executive summary, key metrics, strategic decisions |
| Weekly operating review | Status, metrics, blockers, next actions |
| Customer QBR | Account health, usage, value delivered, expansion |
| Competitive intelligence | Landscape, comparisons, threat assessment |
| Product launch | Narrative arc from problem → solution → proof |
| Sales enablement | Value proposition, objection handling, call to action |

If a template profile is ready, a **Compatibility card** appears below the
deck type selector showing how well the template covers that deck type, with
specific gap warnings (e.g. *"No native chart layout — data-heavy slides will
use stat callouts"*).

### Compatibility card

Appears when a profiled template is selected. Shows:

- Archetype coverage across the template
- Per-deck-type fit score
- Specific gap warnings for the currently selected deck type

Use this to choose the right template before running the agent.

### Run history

Below the Generate button, the last runs for this node are listed:

| Column | Meaning |
|---|---|
| Status | Completed / Failed / In progress |
| Slides | Number of slides generated |
| Pipeline | v1 or v2 |
| Created | When the run started |

A download link appears for every completed run. Runs are scoped to your
organisation — any team member can download a previously generated deck.

### End-to-end generation flow (v2)

When the agent triggers the PowerPoint node, Vee runs:

1. **Content brief assembly** — structured data from upstream nodes is parsed
   into sections (narrative intent, key metrics, evidence, constraints).
2. **Plan** — Claude Sonnet drafts a narrative arc: slide-by-slide intent and
   story role, with no layout IDs yet.
3. **Map** — Claude Sonnet assigns each slide a template layout, writes all
   placeholder text within the estimated character limits, and explains its
   choices.
4. **Validate** — Vee checks every layout ID exists in the profile and every
   text value fits its placeholder. If not, it feeds the errors back to Map
   and retries (up to 2 times).
5. **Inject** — content is written directly into the `.pptx` OOXML — no
   third-party rendering library. The template's fonts, colours, and styling
   are preserved exactly.
6. **Delivery** — the finished `.pptx` is uploaded to Supabase Storage and
   a signed download URL is returned.

Total time for a 10-slide deck: typically 30–60 seconds.

---

## Tips

- **Profile before generating.** The v2 pipeline falls back to v1
  automatically if no profile is ready, but you get much better layout
  choices once the profiler has run. Upload your template the day before
  your first run.
- **Override low-confidence layouts.** Any layout flagged *Needs review*
  has a classification confidence below 70%. Open the layout detail panel and
  manually set the archetype so the planner picks it correctly.
- **Use deck type honestly.** The planner selects layouts based on the
  declared deck type. A board update prompt with deck type set to "General"
  will produce a technically valid deck but miss the structural conventions
  that make board updates scannable.
- **Open a generated deck before sending it.** Character limits are
  estimated from placeholder geometry rather than measured, so a layout
  with an unusual font may still wrap. Spot-check the deck once before
  sharing externally.
