// Auto-populate `display_label` + `usage_hint` for every layout the user
// just uploaded. Mirrors the "Help me" pattern from `prompt-prep-agent` —
// single call to the Lovable AI gateway with tool-calling so the model
// returns a strict JSON shape we can trust without re-parsing prose.
//
// Best-effort by design: the upload flow calls this and ignores any
// failure (logged on the server). Hints are polish, not correctness — a
// template with no hints still works, the planner just gets less context.
//
// Why OpenAI via the gateway and not Claude direct: the user explicitly
// requested OpenAI, and unlike the deck planner this isn't latency- or
// strictness-sensitive enough to justify the extra ANTHROPIC_API_KEY
// path. `openai/gpt-5-mini` lands the response in ~2-3s.

import type { Layout } from "../_shared/pptx/schema.ts";

export interface GeneratedHint {
  layout_id: string;
  display_label: string;
  usage_hint: string;
}

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "openai/gpt-5-mini";

const SYSTEM_PROMPT = `You annotate PowerPoint slide layouts so a downstream AI can pick the right one for each slide.

For each layout you are given:
- its file id (e.g. "slideLayout5"),
- its OOXML name (e.g. "Title & Bullets", "Big Fact", "Quote"),
- the count and types of its placeholders (title / body / pic / sldNum / etc.),
- whether it has an image placeholder.

Return two short strings per layout:
- display_label: 1–3 words, sentence-cased, descriptive of the slide's role (e.g. "Section divider", "Big stat", "Customer quote", "Bulleted body"). Avoid trailing punctuation.
- usage_hint: ONE sentence (max ~20 words). Tell a writer when to pick this layout — what kind of content fits. Mention the medium implied by the placeholder mix (image / video / quote / metric / bullets) when relevant.

Style rules:
- UK English.
- Be concrete. Prefer "Use to highlight a single metric" over "Use this layout for emphasis".
- Don't restate the layout name verbatim in the hint.
- Title/body-only layouts are content slides; image-heavy ones are visual breaks; section/divider layouts are transitions.
- Layouts named "Blank" or with only an sldNum placeholder are catch-alls — say so plainly.

Output via the \`generate_layout_hints\` tool. Order the array to match the input order.`;

interface LayoutSummary {
  id: string;
  name: string;
  placeholder_count: number;
  placeholder_types: string[];
  has_image_placeholder: boolean;
}

function summariseLayouts(layouts: Layout[]): LayoutSummary[] {
  return layouts.map((l) => ({
    id: l.id,
    name: l.name,
    placeholder_count: l.placeholders.length,
    placeholder_types: l.placeholders.map((p) => p.type ?? "?"),
    has_image_placeholder: l.has_image_placeholder,
  }));
}

/** Call the gateway with a 15s hard timeout so a slow upstream can never
 *  stall the upload response longer than that. */
async function callGatewayWithTimeout(body: unknown, apiKey: string): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  try {
    return await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function generateLayoutHints(
  layouts: Layout[],
): Promise<GeneratedHint[]> {
  if (layouts.length === 0) return [];

  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) {
    console.warn("[generateLayoutHints] LOVABLE_API_KEY not set — skipping");
    return [];
  }

  const summary = summariseLayouts(layouts);

  const res = await callGatewayWithTimeout(
    {
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Annotate these ${summary.length} layouts:\n\n${JSON.stringify(summary, null, 2)}`,
        },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "generate_layout_hints",
            description:
              "Return display_label + usage_hint for every input layout, in the same order.",
            parameters: {
              type: "object",
              properties: {
                hints: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      layout_id: {
                        type: "string",
                        description: "Must match the input layout id verbatim.",
                      },
                      display_label: {
                        type: "string",
                        description: "1–3 words, sentence-cased.",
                      },
                      usage_hint: {
                        type: "string",
                        description: "One sentence telling a writer when to use this layout.",
                      },
                    },
                    required: ["layout_id", "display_label", "usage_hint"],
                  },
                },
              },
              required: ["hints"],
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "generate_layout_hints" } },
    },
    apiKey,
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error(
      `[generateLayoutHints] gateway ${res.status}: ${text.slice(0, 200)}`,
    );
    return [];
  }

  const data = await res.json();
  const toolCall = data?.choices?.[0]?.message?.tool_calls?.[0];
  if (!toolCall?.function?.arguments) {
    console.error("[generateLayoutHints] no tool_calls in response");
    return [];
  }

  let parsed: { hints?: GeneratedHint[] };
  try {
    parsed = JSON.parse(toolCall.function.arguments);
  } catch (err) {
    console.error("[generateLayoutHints] JSON parse failed:", err);
    return [];
  }

  const knownIds = new Set(layouts.map((l) => l.id));
  const hints = (parsed.hints ?? []).filter(
    (h) =>
      h &&
      typeof h.layout_id === "string" &&
      knownIds.has(h.layout_id) &&
      typeof h.display_label === "string" &&
      typeof h.usage_hint === "string",
  );

  return hints;
}
