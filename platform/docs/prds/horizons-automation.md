# PRD — Horizons Release-Notes Automation + Article Hero Redesign

**Status**: Draft for review
**Author**: John McMahon (drafted with Claude)
**Date**: 2026-05-16
**Scope**: Automation pipeline + visual redesign of article heroes on Horizons

---

## Context

Horizons (the public changelog at `/horizons`) is the front door for every feature we ship. Today it is hand-authored: every entry requires editing two TypeScript arrays (`CHANGELOG_TILES` in [src/pages/Horizons.tsx:304](../../src/pages/Horizons.tsx) and `CHANGELOG_DATA` in [src/pages/ChangelogMonth.tsx:18](../../src/pages/ChangelogMonth.tsx)) and shipping a deploy. The process is slow, easy to forget, and disconnected from the actual shipping workflow — which means features often go live without a public release note.

Two friction points become the focus:

1. **No automation between merging code and publishing release notes.** When a feature ships, nothing prompts anyone to write the Horizons entry. Quality and consistency are uneven.
2. **Visual inconsistency between month tiles and article heroes.** Each month on Horizons has a distinctive galactic visual (May 2026 = Andromeda, Apr 2026 = Helix Nebula, etc.), but click into an article and the hero is just a flat dark navy panel. The month identity is lost the moment you go deep.

This PRD addresses both. The aim is: when an engineer merges a new feature, an outcome-focused draft entry appears in a review queue within ~60 seconds; a marketer approves and publishes in a few minutes; and the published article wears its month's visual identity proudly.

A non-negotiable principle for the copy: **lead with the outcome the user gets, not the feature itself**. Talk to the pain solved or the gain delivered. Implementation specifics are fine to mention but are never the headline.

---

## Goals

- **Reduce time-to-publish** for a new feature's Horizons entry from "manual, often forgotten" → "auto-drafted at merge, ~5 minute human review".
- **Ensure 100% coverage**: every shipped feature gets a public-facing release note.
- **Enforce outcome-focused voice** through the AI drafting prompt and the PR template.
- **Visually unify** month tiles and article heroes by sharing the galactic image, with a legibility overlay.
- **Zero workflow change for fixes**: bug fixes, chores, refactors, and internal work generate nothing.

## Non-goals

- Automating "Next" (roadmap) or "Later" (strategy) sections of Horizons. Only "Now" / changelog is automated.
- A general-purpose CMS. The reviewer UI is purpose-built for Horizons.
- Auto-publishing without human review. Quality matters more than speed.
- Backfilling release notes for past features. Forward-looking only.

---

## Product decisions

| Decision | Choice | Rationale |
|---|---|---|
| Publish flow | **AI drafts → human approves** | Outcome-focused copy needs editorial judgment; auto-publish risks off-message posts |
| Feature signal | **PR label `horizon: feature`** | Reliable, zero false positives; pairs with a PR-template checkbox |
| Storage | **Supabase `release_notes_documents` table** | Already exists in schema (unused); enables draft state, editing, audit trail without code deploys |
| PRD scope | **Bundled** (automation + article hero redesign in one PRD) | Tightly related — every new auto-generated entry will surface in the redesigned hero |

---

## User flow

**Primary actor**: PR author (engineer)
**Secondary actor**: Marketing / Product reviewer (approves & publishes drafts)
**Tertiary actor**: Visitor of `/horizons` (reads published entries)

### Happy path

1. Engineer opens a PR shipping a new user-facing feature.
2. PR template prompts the engineer to fill in two short fields: **Pain solved** and **Gain delivered**. Engineer ticks the "this is a Horizons release" checkbox, which auto-applies the `horizon: feature` label.
3. Reviewer merges the PR.
4. GitHub Action fires (`pull_request: closed` + `merged: true` + label present) and POSTs PR metadata to a Supabase Edge Function `horizons-draft`.
5. Edge function calls the Claude API with PR title, description (with Pain/Gain), diff summary, and existing published entries from the same month (for tone). It writes a row into `release_notes_documents` with `status='draft'`, the current month bucket, and the month's galaxy image path.
6. Marketing/Product reviewer opens `/horizons/drafts`, sees the new draft, edits as needed, clicks Publish.
7. Status flips to `published` → entry is live on `/horizons` and a permalink article page.

### Off-path behaviours

- **No label** → no draft. Silent by design.
- **AI generation fails** → draft is still created with placeholder copy + a flag so the reviewer writes from scratch. Never block a release.
- **Draft sits unpublished > 7 days** → weekly digest email surfaces stale drafts to marketing.
- **Month rolls over with no image yet** → fall back to a default galaxy and add a "needs new month asset" flag.

---

## Detailed requirements

### 1. Migrate content to Supabase

The three `release_notes_*` tables already exist in the schema but are unused. Move the source of truth out of TypeScript arrays.

**Schema** (verify against current migrations before authoring the new one):

- `release_notes_documents`
  - `id`, `slug`, `month_slug` (e.g. `may-2026`), `title`, `tag`, `read_time_min`
  - `description` (1-sentence tile lede), `content_md` (full article body)
  - `image_path` (galaxy asset path)
  - `status` (`draft` | `published` | `archived`), `published_at`
  - `outcome_pain`, `outcome_gain` (audit fields, also injected into content)
  - `source_pr_url`, `created_by_user_id`
- `release_notes_versions` — append-only edit history
- `release_notes_audits` — who-did-what (draft created, edited, published, rejected)

**New hook**: `src/hooks/useHorizonsContent.ts` — Supabase fetch with TanStack Query (same pattern as other Vee hooks). Returns `{ tiles, entriesByMonth }`.

**Migration**: One-off SQL script that seeds the table from the current `CHANGELOG_DATA` and `CHANGELOG_TILES`. After this lands, the TS arrays are deleted in the same PR.

### 2. Feature-detection pipeline

**Trigger**: `.github/workflows/horizons-draft.yml` runs on `pull_request: closed` when `merged === true` AND label `horizon: feature` is present.

**Repo setup**:
- `.github/labels.yml` adds `horizon: feature` label (deep purple, matches Vee accent `#594CE8`)
- `.github/pull_request_template.md` adds:
  - Checkbox: "☐ This PR ships a user-facing feature (apply `horizon: feature` label)"
  - Section: **Outcome** with sub-fields **Pain solved** and **Gain delivered**
  - Note: "Skip for fixes, chores, refactors, internal-only work"

**Workflow action**: POSTs to the Supabase Edge Function with PR number, title, body, merged-by user, diff summary (file paths + line counts), and the Pain/Gain fields parsed from the PR body.

### 3. AI draft generation (Edge Function `horizons-draft`)

**Inputs**:
- PR title, description, parsed Pain/Gain fields
- Linked ticket URL if found in PR body (Linear / Notion)
- Diff stat summary
- Last 3-5 published entries in the same month (for tone calibration)

**Prompt principles** (encoded in the system prompt):
- Lead with pain or gain, never with feature name.
- No implementation jargon (no component names, no DB tables, no internal terminology).
- Voice matches existing Horizons entries: warm, confident, second-person where appropriate.
- Title pattern: `<Surface or product area> — <Outcome>` (matches existing "GTM HQ — Strategy Command Centre").
- Tile description (1 sentence): outcome-led, < 140 chars.
- Body: 200-400 words. Sections: a short "What's New" + a "Why It Matters" framed around Pain/Gain.

**Outputs** (matched to schema):
- `title`, `tag` (classified from a fixed taxonomy: Strategy, Intelligence, Media, Governance, Connected Workspace, Foundation, Intelligence Layer), `read_time_min`, `description`, `content_md`

**Image assignment**: Pull the current month's `image_path` from any existing row for that `month_slug`. If the month has no asset yet, use `galaxy-default.png` and flag for manual upload.

**Model**: Claude Sonnet 4.6 for cost/latency balance. Opus 4.7 only if a quality regression is observed in eval.

### 4. Reviewer UI — `/horizons/drafts`

New protected page (role-gated to marketing/product roles via Clerk + RLS).

Components (new):
- `src/pages/HorizonsDrafts.tsx` — list view
- `src/components/horizons/DraftCard.tsx` — row showing source PR, title, age, status
- `src/components/horizons/DraftEditor.tsx` — edit interface

Features:
- List of drafts, most recent first. Filters: status (draft/published/archived), month.
- Click → edit. Reuse the markdown editor used elsewhere in Vee for artefact content (check existing GTM HQ artefact patterns).
- Actions: **Save**, **Publish**, **Reject** (archive), **Re-generate** (re-call Claude with edited prompt or new ticket link).
- Side panel shows the originating PR + Pain/Gain fields for context.
- Diff view: AI's last draft vs. current edited state, for transparency.

### 5. Article hero redesign

Modify [src/pages/ChangelogItem.tsx](../../src/pages/ChangelogItem.tsx) and [src/pages/ChangelogMonth.tsx](../../src/pages/ChangelogMonth.tsx):

**Visual spec**:
- Full-bleed hero background using the month's galaxy image (`background-image: url(<image_path>); background-size: cover; background-position: center;`).
- Darkening overlay using the canonical pattern from [src/components/ui/gradient-hero.tsx:213](../../src/components/ui/gradient-hero.tsx) (`HERO_GRADIENT` + `HERO_RADIAL` constants):
  - Base veil: `rgba(50, 48, 82, 0.65)` solid layer
  - Plus linear gradient `rgba(45, 27, 110, 0.55)` (top) → `rgba(45, 27, 110, 0.85)` (bottom) for stronger contrast near the byline
  - Radial glow from top-right at `rgba(89, 76, 232, 0.18)` for brand accent
- Foreground text stays white (`#F8F8FF`) per Vee design system.
- Existing labels preserved: "Now / Month Year" eyebrow, category badge (Vee Indigo `#594CE8` solid), title (H1, 60px, weight 800), byline ("JM John McMahon · 3 min read").
- Text container `max-w-3xl mx-auto` centered, vertical padding tuned to keep hero ≥ 480px desktop / 320px mobile.

**Contrast verification**: Sample 3 galaxy images visually + use browser devtools to confirm body text meets **WCAG AA (4.5:1)** against the darkest 25% of the underlying image. Tune overlay opacity up if needed.

**Reuse**: `HERO_GRADIENT` and `HERO_RADIAL` from `gradient-hero.tsx` so we don't fork the design language.

### 6. Stale-draft digest

Supabase scheduled function (weekly, Monday 9am ET):
- Query: `status='draft' AND created_at < now() - interval '7 days'`
- Email marketing the list with deep links.

---

## Critical files

**Modified**:
- [src/pages/Horizons.tsx](../../src/pages/Horizons.tsx) — replace `CHANGELOG_TILES` with `useHorizonsContent()`
- [src/pages/ChangelogMonth.tsx](../../src/pages/ChangelogMonth.tsx) — replace `CHANGELOG_DATA` with hook + apply hero redesign
- [src/pages/ChangelogItem.tsx](../../src/pages/ChangelogItem.tsx) — apply hero redesign with galaxy image + overlay
- [src/App.tsx](../../src/App.tsx) — register `/horizons/drafts` route under `ProtectedRoute`

**New**:
- `src/hooks/useHorizonsContent.ts`
- `src/pages/HorizonsDrafts.tsx`
- `src/components/horizons/DraftCard.tsx`
- `src/components/horizons/DraftEditor.tsx`
- `supabase/migrations/<timestamp>_horizons_seed.sql`
- `supabase/functions/horizons-draft/index.ts`
- `supabase/functions/horizons-stale-digest/index.ts`
- `.github/workflows/horizons-draft.yml`
- `.github/pull_request_template.md`
- `.github/labels.yml`

## Reusable utilities to lean on

- `HERO_GRADIENT` / `HERO_RADIAL` in [src/components/ui/gradient-hero.tsx](../../src/components/ui/gradient-hero.tsx) — overlay/contrast pattern
- Tokens in `DESIGN_SYSTEM.md` (root) — colours, type scale, eyebrow/badge spec
- Clerk + AuthContext — role-gating drafts page
- Existing markdown editor pattern used in GTM HQ artefacts — for `DraftEditor`
- TanStack Query patterns in `src/hooks/` — for `useHorizonsContent`

---

## Verification plan

1. **Migration smoke test**: Run seed. Visit `/horizons` — every existing tile and article renders identically from Supabase. Diff against pre-migration screenshots.
2. **Hero redesign**: Visit `/changelog/may-2026/gtm-hq-strategy-command-centre` and 5 other articles across different months. Confirm:
   - Galaxy image renders behind hero text
   - Overlay applies; text is legible
   - All four text elements present and styled per spec
   - Browser devtools contrast check passes WCAG AA on the darkest patch
3. **End-to-end PR trigger**: Open a test PR titled "feat: test horizons automation" with the `horizon: feature` label and Pain/Gain filled. Merge. Confirm a `release_notes_documents` row appears with `status='draft'` within 60s.
4. **Filter correctness**: Open a PR without the label, merge — confirm no draft created.
5. **Draft UI happy path**: Sign in as a marketing role, visit `/horizons/drafts`, edit the test draft, publish, confirm it's live on `/horizons`.
6. **Outcome-copy spot check**: Run the draft generator against the last 5 real shipped features. For each: does the title lead with outcome? Does the lede mention pain or gain in the first sentence? Manual scoring, target 4/5 pass.
7. **Stale digest**: Backdate a draft 8 days, trigger the digest function manually, confirm the email lists it.

---

## Phasing

| Phase | Scope | Estimate |
|---|---|---|
| 1. Data move | Migrate `CHANGELOG_DATA` + `CHANGELOG_TILES` to Supabase; swap reads; no behaviour change | 2-3 days |
| 2. Hero redesign | Apply galaxy hero + overlay to article + month pages | 1 day |
| 3. Drafts UI | `/horizons/drafts` list + editor; marketing can use it as a CMS even pre-automation | 2-3 days |
| 4. Automation | GitHub Action + Edge Function + Claude prompt | 2-3 days |
| 5. Polish | Weekly digest, re-generate flow, audit trail UI | 1-2 days |

Phases 1–3 deliver value standalone (better visuals, CMS for marketing) even if Phase 4 slips. Phase 4 is where the automation magic lands.

---

## Risks & open questions

| Risk | Likelihood | Mitigation |
|---|---|---|
| AI generates off-message copy that gets published | Low (human approval gate) | Reviewer is the quality bar; re-generate button if needed |
| Galaxy images too bright for white text on some patches | Medium | Overlay tuned for worst case; test against 5+ images before ship |
| Engineers forget the label | High | PR template checkbox prompts; weekly digest surfaces missed feature PRs |
| Schema columns on `release_notes_documents` don't match what we need | Low | Verify current column list before migration; add columns as needed |
| Claude API rate limits / latency in the Edge Function | Low | Function is fire-and-forget; failed drafts get a placeholder so PR merge is never blocked |
| Markdown editor reuse turns out to be more work than expected | Medium | Phase 3 estimate has buffer; fall back to a plain textarea + preview if needed |

**Open questions to resolve before Phase 1**:
- Confirm exact column set on `release_notes_documents` (read schema; may need ALTER TABLE)
- Confirm which Vee role gates `/horizons/drafts` access (marketing? product? both?)
- Confirm Claude API key + Supabase Edge Function secrets setup
