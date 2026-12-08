// Anthropic deck planner.
//
// `planDeck(input)` → `{ plan, tokensIn, tokensOut }`.
//
// Why the direct Anthropic SDK and not the Lovable AI Gateway: the
// gateway (see `supabase/functions/star-executor/index.ts` line ~600)
// remaps `claude-*` model ids to `openai/gpt-5-*`, which would break
// the strict JSON contract this planner depends on. Using the SDK
// directly means Claude's own structured-output reliability carries
// through.
//
// Token budget (plan §token-budget-enforcement):
//   Soft cap:   max_tokens = 10_000 (Claude's output ceiling).
//   Hard cap:   refuse if projected input+output > 30_000.
//   Retry:      on Zod validation failure, one retry that feeds the
//               validation errors back to Claude as a correction hint.

import Anthropic from "https://esm.sh/@anthropic-ai/sdk@0.32.0";

import {
  DeckPlanSchema,
  type DeckPlan,
  type ParsedMetadata,
} from "./schema.ts";

const MODEL = "claude-sonnet-4-5-20250929";
const SOFT_MAX_TOKENS = 10_000;
const HARD_TOTAL_BUDGET = 30_000;

export interface PlanDeckInput {
  prompt: string;
  audience?: string;
  tone?: string;
  slideRange: { min: number; max: number };
  inputs: Record<string, unknown>;
  images: Array<{ url: string; caption?: string; preferredPlacement?: string }>;
  metadata: ParsedMetadata;
  layoutHints: Array<{ layout_id: string; display_label: string | null; usage_hint: string | null }>;
}

export interface PlanDeckResult {
  plan: DeckPlan;
  tokensIn: number;
  tokensOut: number;
}

export class TokenBudgetExceededError extends Error {
  constructor(public projected: number) {
    super(`pptx planner: projected tokens ${projected} exceeds budget ${HARD_TOTAL_BUDGET}`);
    this.name = "TokenBudgetExceededError";
  }
}

const SYSTEM_PROMPT = `You plan a PowerPoint deck that will be rendered inside a user-supplied template.

You are given:
 - A layout index: each layout has an id, a display name, and a list of placeholders with their OOXML idx, type, and name.
 - Admin-authored hints for some layouts (use these to bias layout choice).
 - A prompt describing the deck's purpose.
 - Structured input data from the upstream flow.
 - An optional array of images (each with an index, url, and caption).
 - A slide-count range \`{ min, max }\`.

Your job is to return a JSON object \`{ title, slides: [...] }\` where each slide:
 - Picks a \`layoutId\` from the index.
 - Fills \`placeholders\` by idx, choosing content kind \`"string"\`, \`"list"\`, or \`"image"\`.
   * \`"string"\`: short text run, suitable for titles or body paragraphs.
   * \`"list"\`: bullets — each array item renders as one paragraph.
   * \`"image"\`: references an image by its index in the request \`images\` array.

Hard rules:
 - Output MUST be valid JSON that parses cleanly. No prose, no markdown, no code fences.
 - Every \`layoutId\` MUST appear in the provided layout index.
 - The total slide count MUST sit inside the requested range.
 - Do not invent placeholders. Only use idx values that appear on the chosen layout.
 - Do not leave placeholders blank — either fill them or pick a different layout.
 - Bullets max 8 per slide; bullet length max ~120 chars; strings max ~180 chars.
 - If you reference an image that the request does not provide, the pipeline will drop the slide — prefer layouts without image placeholders if no image suits.

Style:
 - Match the requested audience + tone.
 - Open with a title slide, close with a clear next-steps / contact slide.
 - Use lists for anything that reads as three-or-more parallel items.`;

export async function planDeck(input: PlanDeckInput): Promise<PlanDeckResult> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    throw new Error("pptx planner: ANTHROPIC_API_KEY not set");
  }

  const userMessage = buildUserMessage(input);

  // Pre-flight estimate — Claude's own tokenizer isn't available through
  // the SDK in Deno without a fetch to a separate endpoint, so we use a
  // conservative char-count heuristic (PRD §7: 3.5 chars / token).
  const projectedInput = Math.ceil((SYSTEM_PROMPT.length + userMessage.length) / 3.5);
  const projected = projectedInput + SOFT_MAX_TOKENS;
  if (projected > HARD_TOTAL_BUDGET) {
    throw new TokenBudgetExceededError(projected);
  }

  const client = new Anthropic({ apiKey });

  let attempt = 0;
  let lastParseErr: string | null = null;
  // One retry on validation failure. Second failure bubbles up.
  while (attempt < 2) {
    const content =
      attempt === 0
        ? userMessage
        : `${userMessage}\n\nYour previous response failed validation:\n${lastParseErr}\n\nReturn a corrected JSON object that satisfies the schema.`;

    const resp = await client.messages.create({
      model: MODEL,
      max_tokens: SOFT_MAX_TOKENS,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
    });

    const raw = extractJsonBlock(resp.content);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch (err) {
      lastParseErr = `JSON parse error: ${(err as Error).message}`;
      attempt += 1;
      continue;
    }

    const validated = DeckPlanSchema.safeParse(parsedJson);
    if (!validated.success) {
      lastParseErr = validated.error.errors
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join("; ");
      attempt += 1;
      continue;
    }

    // Range + layoutId sanity — business rules the schema doesn't enforce.
    if (
      validated.data.slides.length < input.slideRange.min ||
      validated.data.slides.length > input.slideRange.max
    ) {
      lastParseErr = `slide count ${validated.data.slides.length} outside range [${input.slideRange.min}, ${input.slideRange.max}]`;
      attempt += 1;
      continue;
    }
    const layoutIds = new Set(input.metadata.layouts.map((l) => l.id));
    const unknownLayout = validated.data.slides.find((s) => !layoutIds.has(s.layoutId));
    if (unknownLayout) {
      lastParseErr = `unknown layoutId "${unknownLayout.layoutId}"`;
      attempt += 1;
      continue;
    }

    return {
      plan: validated.data,
      tokensIn: resp.usage?.input_tokens ?? projectedInput,
      tokensOut: resp.usage?.output_tokens ?? 0,
    };
  }

  throw new Error(`pptx planner: validation failed after retry — ${lastParseErr}`);
}

// ── Helpers ─────────────────────────────────────────────────────────

function buildUserMessage(input: PlanDeckInput): string {
  const layoutIndex = input.metadata.layouts.map((l) => {
    const hint = input.layoutHints.find((h) => h.layout_id === l.id);
    return {
      id: l.id,
      name: hint?.display_label ?? l.name,
      usage_hint: hint?.usage_hint ?? undefined,
      placeholders: l.placeholders.map((p) => ({ idx: p.idx, type: p.type, name: p.name })),
      has_image_placeholder: l.has_image_placeholder,
    };
  });

  return JSON.stringify({
    prompt: input.prompt,
    audience: input.audience ?? null,
    tone: input.tone ?? null,
    slide_range: input.slideRange,
    images: input.images.map((img, i) => ({ index: i, caption: img.caption ?? null, placement: img.preferredPlacement ?? null })),
    inputs: input.inputs,
    theme: input.metadata.theme,
    slide_dimensions_emu: {
      width: input.metadata.slide_width_emu,
      height: input.metadata.slide_height_emu,
    },
    layouts: layoutIndex,
  }, null, 2);
}

/**
 * Claude's `messages.create` returns a `content` array of blocks; the
 * text block is usually first. We concatenate all text blocks then
 * strip any accidental code-fence wrapping in case Claude ignored the
 * "no markdown" instruction.
 */
function extractJsonBlock(content: Anthropic.Messages.ContentBlock[]): string {
  const text = content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) return fence[1].trim();
  return text.trim();
}
