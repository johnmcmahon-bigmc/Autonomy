// Stage 2 of the v2 pipeline: layout mapping.
//
// Takes a NarrativePlan + a TemplateProfile (with character limits,
// archetypes, fit scores) → produces a SlideManifest with concrete
// layout selections and populated placeholder text that respects the
// profile's hard limits.
//
// Temperature 0.2: precision matters here. We want the same plan + same
// profile to produce stable layout choices and consistent rewriting.

import Anthropic from "https://esm.sh/@anthropic-ai/sdk@0.32.0";

import {
  SlideManifestSchema,
  type LayoutProfile,
  type NarrativePlan,
  type SlideManifest,
  type TemplateProfile,
} from "./profile-schema.ts";

const MODEL = "claude-sonnet-4-5-20250929";
const MAX_TOKENS = 8_000;
const HARD_TOTAL_BUDGET = 60_000;
const TEMPERATURE = 0.2;

export interface QADefect {
  slide_position: number;
  severity: string;
  type: string;
  evidence: string;
  fix_hint: string;
  affected_placeholder?: string;
}

export interface MapToManifestResult {
  manifest: SlideManifest;
  tokensIn: number;
  tokensOut: number;
}

const SYSTEM_PROMPT = `You are the layout-and-content composer. You produce a SlideManifest that downstream code uses to inject text into PowerPoint XML. Your output must respect the constraints in the TemplateProfile exactly.

NON-NEGOTIABLE RULES:
1. Every slide MUST use exactly one layout from the TemplateProfile.layouts list that is NOT excluded.
2. Every populated placeholder string MUST satisfy:
     value.length <= placeholder.max_chars_one_line  (if you want it on one line)
     value.length <= placeholder.max_chars_two_lines (if 2-line wrap is acceptable)
   For placeholders with wrap_risk: "high", strongly prefer one-line content.
3. If a plan slide cannot be expressed within constraints, REWRITE it shorter — do not truncate mid-sentence and do not output content that violates limits.
4. Do not repeat the same layout_id in 3 consecutive positions.
5. Use smart quotes (' ' " ") encoded as XML entities: ‘ ’ “ ”
6. Position numbering MUST be contiguous from 1 to N.

LAYOUT SELECTION HEURISTIC:
For each plan slide:
  candidates = layouts where archetype matches plan slide's intent OR layout.fit_for_archetypes[plan.intent] >= 0.7
  Filter out excluded.
  Filter out layouts whose placeholder capacities cannot hold the plan's content.
  If 0 candidates: fall back to blank_canvas archetype, or nearest-fit with warning.
  If multiple: prefer the layout with highest archetype_confidence, then variety (don't repeat the previous slide's layout unless intent is genuinely parallel).

CONTENT REWRITING RULES:
- Plan headline → layout title placeholder. If headline exceeds max_chars, rewrite to a shorter phrasing. Preserve meaning.
- Plan support → layout subtitle/body placeholder. Same rule.
- Plan evidence → bullets, quote text, or stat value depending on visual_requirement.
- For stat layouts: extract the dominant number from evidence; place it in the stat placeholder. Place the explanatory phrase in the label placeholder.
- For pull_quote layouts: place the quote in the quote placeholder; place the attribution in the attribution placeholder.

OUTPUT FORMAT — return STRICT JSON, no prose, no markdown, no code fences:
{
  "title": "Deck title",
  "slides": [
    {
      "position": 1,
      "layout_id": "slideLayout1",
      "source_slide_file": "ppt/slideLayouts/slideLayout1.xml",
      "placeholders": {
        "0": { "value": "Title text", "char_count": 10, "kind": "string" },
        "1": { "value": "Subtitle", "char_count": 8, "kind": "string" }
      },
      "rationale": "Why this layout was chosen (1 sentence)",
      "warnings": [],
      "speaker_notes": "Optional speaker notes"
    }
  ]
}`;

export async function mapToManifest(
  plan: NarrativePlan,
  profile: TemplateProfile,
  priorDefects?: QADefect[],
): Promise<MapToManifestResult> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) throw new Error("map.ts: ANTHROPIC_API_KEY not set");

  const userMessage = buildUserMessage(plan, profile, priorDefects);

  const projectedInput = Math.ceil((SYSTEM_PROMPT.length + userMessage.length) / 3.5);
  const projected = projectedInput + MAX_TOKENS;
  if (projected > HARD_TOTAL_BUDGET) {
    throw new Error(`map.ts: projected tokens ${projected} exceeds budget ${HARD_TOTAL_BUDGET}`);
  }

  const client = new Anthropic({ apiKey });

  let attempt = 0;
  let lastErr: string | null = null;
  while (attempt < 2) {
    const content = attempt === 0
      ? userMessage
      : `${userMessage}\n\nYour previous response failed validation:\n${lastErr}\n\nReturn a corrected JSON object.`;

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

    const validated = SlideManifestSchema.safeParse(parsed);
    if (!validated.success) {
      lastErr = validated.error.errors
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join("; ");
      attempt++;
      continue;
    }

    return {
      manifest: validated.data,
      tokensIn: resp.usage?.input_tokens ?? projectedInput,
      tokensOut: resp.usage?.output_tokens ?? 0,
    };
  }

  throw new Error(`map.ts: validation failed after retry — ${lastErr}`);
}

// ── helpers ──────────────────────────────────────────────────────────

function buildUserMessage(
  plan: NarrativePlan,
  profile: TemplateProfile,
  priorDefects?: QADefect[],
): string {
  const layouts = profile.layouts.map((l) => layoutToPromptShape(l));

  return JSON.stringify({
    plan,
    template: {
      slide_width_emu: profile.slide_width_emu,
      slide_height_emu: profile.slide_height_emu,
      theme: profile.theme,
      layouts,
    },
    prior_defects: priorDefects ?? [],
  }, null, 2);
}

function layoutToPromptShape(l: LayoutProfile) {
  return {
    layout_id: l.layout_id,
    source_file: l.source_file,
    name: l.friendly_label || l.original_name,
    archetype: l.archetype,
    archetype_confidence: l.archetype_confidence,
    secondary_archetypes: l.secondary_archetypes,
    fit_for_archetypes: l.fit_for_archetypes,
    use_when: l.use_when,
    avoid_when: l.avoid_when,
    has_image_placeholder: l.has_image_placeholder,
    placeholders: l.placeholders.map((p) => ({
      idx: p.idx,
      type: p.type,
      name: p.name,
      max_chars_one_line: p.max_chars_one_line,
      max_chars_two_lines: p.max_chars_two_lines,
      wrap_risk: p.wrap_risk,
      font_size_pt: p.font_size_pt,
    })),
  };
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
