// Stage 1 of the v2 pipeline: narrative planning.
//
// Takes a ContentBrief + a summary of which archetypes the template
// supports → returns a NarrativePlan (story arc, slide intents, no
// layouts yet).
//
// Why this is split from Map: the Plan stage cares about story.
// Layout selection is downstream. Splitting them keeps each prompt
// small and observable, and lets us tell whether a failed deck
// failed editorially (bad story) or compositionally (right story,
// wrong layout).

import Anthropic from "https://esm.sh/@anthropic-ai/sdk@0.32.0";

import {
  NarrativePlanSchema,
  type ContentBrief,
  type NarrativePlan,
  type TemplateProfile,
} from "./profile-schema.ts";

const MODEL = "claude-sonnet-4-5-20250929";
const MAX_TOKENS = 4_000;
const HARD_TOTAL_BUDGET = 30_000;
const TEMPERATURE = 0.7; // editorial variety

export interface PlanNarrativeResult {
  plan: NarrativePlan;
  tokensIn: number;
  tokensOut: number;
}

const SYSTEM_PROMPT = `You are the editorial planner for a deck generation system. You receive a content brief and produce a slide-by-slide narrative plan.

You do NOT pick layouts. A separate stage handles that.

You DO decide: how many slides, what each slide says, what evidence supports it, what visual the slide needs (hero photo, stat, quote, list, image grid, etc.), and how the slides flow as a story.

EDITORIAL PRINCIPLES:
- Lead with the hook, not the agenda.
- Every slide earns its slot. If a slide is filler, cut it.
- Stat slides are reserved for stats that ARE the argument, not decoration.
- Pull-quotes capture the user's framing of an idea, not generic phrases.
- Section dividers are used at narrative pivots, not every 3 slides.
- Closing slides reference what comes next, not "thank you".
- Within the slide_range, prefer the lower bound unless content density demands more.

OUTPUT FORMAT — return STRICT JSON matching this shape, no prose, no markdown, no code fences:
{
  "title": "Deck title (1 line)",
  "narrative_arc": ["hook", "evidence", "tension", "resolution", "action"],
  "slides": [
    {
      "position": 1,
      "intent": "cover" | "section_divider" | "stat_callout" | "pull_quote" | "title_with_bullets" | "side_image_with_text" | "two_column_compare" | "three_image_grid" | "full_bleed_image" | "agenda" | "closing" | "blank_canvas",
      "narrative_role": "hook" | "frame" | "evidence" | "tension" | "resolution" | "action" | "close",
      "headline": "1 sentence — the slide's main message in plain language",
      "support": "1 sentence supporting line (or null for stat/quote slides)",
      "evidence": "Underlying fact/data/quote (or null if none)",
      "visual_requirement": "hero_photo" | "stat" | "quote" | "list" | "image_grid" | "none",
      "density": "sparse" | "balanced" | "dense"
    }
  ]
}`;

export class PlanTokenBudgetError extends Error {
  constructor(public projected: number) {
    super(`pptx planner: projected tokens ${projected} exceeds budget ${HARD_TOTAL_BUDGET}`);
    this.name = "PlanTokenBudgetError";
  }
}

export async function planNarrative(
  brief: ContentBrief,
  profile: TemplateProfile,
): Promise<PlanNarrativeResult> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) throw new Error("plan.ts: ANTHROPIC_API_KEY not set");

  const userMessage = buildUserMessage(brief, profile);

  // Token budget pre-flight (3.5 chars/token heuristic)
  const projectedInput = Math.ceil((SYSTEM_PROMPT.length + userMessage.length) / 3.5);
  const projected = projectedInput + MAX_TOKENS;
  if (projected > HARD_TOTAL_BUDGET) throw new PlanTokenBudgetError(projected);

  const client = new Anthropic({ apiKey });

  let attempt = 0;
  let lastErr: string | null = null;
  while (attempt < 2) {
    const content = attempt === 0
      ? userMessage
      : `${userMessage}\n\nYour previous response failed validation:\n${lastErr}\n\nReturn a corrected JSON object that satisfies the schema.`;

    const resp = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      temperature: TEMPERATURE,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
    });

    const raw = extractJson(resp.content);
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      lastErr = `JSON parse error: ${(err as Error).message}`;
      attempt++;
      continue;
    }

    const validated = NarrativePlanSchema.safeParse(parsed);
    if (!validated.success) {
      lastErr = validated.error.errors
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join("; ");
      attempt++;
      continue;
    }

    if (
      validated.data.slides.length < brief.slide_range.min
      || validated.data.slides.length > brief.slide_range.max
    ) {
      lastErr = `slide count ${validated.data.slides.length} outside range [${brief.slide_range.min}, ${brief.slide_range.max}]`;
      attempt++;
      continue;
    }

    return {
      plan: validated.data,
      tokensIn: resp.usage?.input_tokens ?? projectedInput,
      tokensOut: resp.usage?.output_tokens ?? 0,
    };
  }

  throw new Error(`plan.ts: validation failed after retry — ${lastErr}`);
}

// ── helpers ──────────────────────────────────────────────────────────

function buildUserMessage(brief: ContentBrief, profile: TemplateProfile): string {
  const archetypeSummary = summariseArchetypes(profile);
  const gapsForDeckType = profile.deck_type_gaps.find((g) => g.deck_type === brief.deck_type);

  return JSON.stringify({
    deck_type: brief.deck_type,
    audience: brief.audience ?? null,
    tone: brief.tone ?? null,
    slide_range: brief.slide_range,
    narrative_intent: brief.narrative_intent,
    available_archetypes: archetypeSummary,
    gap_warning: gapsForDeckType
      ? {
        missing: gapsForDeckType.missing,
        fit_score: gapsForDeckType.fit_score,
        guidance: gapsForDeckType.gaps.map((g) => `${g.missing_archetype} → ${g.fallback}`),
      }
      : null,
    source_content: brief.source_content,
    must_include: brief.constraints?.must_include ?? [],
    must_avoid: brief.constraints?.must_avoid ?? [],
  }, null, 2);
}

function summariseArchetypes(profile: TemplateProfile): string[] {
  const seen = new Set<string>();
  for (const layout of profile.layouts) {
    if (layout.archetype && layout.archetype !== "unknown") seen.add(layout.archetype);
    for (const a of layout.secondary_archetypes ?? []) seen.add(a);
  }
  return Array.from(seen);
}

function extractJson(content: Anthropic.Messages.ContentBlock[]): string {
  const text = content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) return fence[1].trim();
  return text.trim();
}
