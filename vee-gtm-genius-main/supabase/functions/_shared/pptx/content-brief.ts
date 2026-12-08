// ContentBrief assembly.
//
// Bridges between the v2 request shape (from STAR executor or the
// AssetNodeModal) and the structured brief consumed by the Plan stage.
//
// Two responsibilities:
//   1. Parse upstream STAR node outputs into deck-type-specific
//      sections. The Think prompt is responsible for producing
//      predictable section headers (per PRD §4.6); we do best-effort
//      markdown section parsing with a graceful raw_text fallback.
//   2. Auto-detect deck type from the prompt + inputs if the caller
//      didn't supply one explicitly.

import type { ContentBrief } from "./profile-schema.ts";

export interface AssembleBriefInput {
  templateId: string;
  prompt: string;
  audience?: string;
  tone?: string;
  slideRange: { min: number; max: number };
  deckType?: string;
  inputs: Record<string, unknown>;
  sourceNodes?: string[];
  brandFooter?: string;
  mustInclude?: string[];
  mustAvoid?: string[];
}

const DECK_TYPE_SIGNALS: Array<{ deck_type: string; keywords: RegExp }> = [
  { deck_type: "competitive_intelligence", keywords: /\b(competitor|competitive|market intel|battlecard|sentiment)\b/i },
  { deck_type: "board_update", keywords: /\b(board|director|quarterly review|q[1-4] review|investor)\b/i },
  { deck_type: "weekly_operating_review", keywords: /\b(wbr|weekly business review|operating review|weekly recap)\b/i },
  { deck_type: "customer_qbr", keywords: /\b(qbr|quarterly business review|customer success|nrr|renewal|expansion)\b/i },
  { deck_type: "product_launch", keywords: /\b(launch|gtm|go-to-market|product release|announcement)\b/i },
  { deck_type: "sales_enablement", keywords: /\b(pipeline|sales|battlecard|objection|talking track|enablement)\b/i },
];

const SECTIONS_BY_DECK_TYPE: Record<string, string[]> = {
  competitive_intelligence: [
    "Competitor developments",
    "Social sentiment",
    "Market trends",
    "Differentiation opportunities",
    "Recommended actions",
  ],
  board_update: [
    "Headline metrics",
    "Segment performance",
    "Risks",
    "Decisions needed",
    "Next quarter",
  ],
  weekly_operating_review: ["Summary", "KPIs", "Variances", "Owners", "Asks"],
  customer_qbr: ["Outcomes since last QBR", "Adoption", "Roadmap", "Renewal asks"],
  product_launch: ["Problem", "Solution", "Proof", "Launch plan", "CTA"],
  sales_enablement: ["Battlecards", "Objections", "Proof points", "Talking tracks"],
};

export function assembleContentBrief(input: AssembleBriefInput): ContentBrief {
  const deckType = input.deckType ?? detectDeckType(input.prompt, input.inputs);
  const rawText = collectRawText(input.inputs);
  const sections = parseSectionsForDeckType(rawText, deckType);

  return {
    brief_id: crypto.randomUUID(),
    deck_type: deckType,
    audience: input.audience,
    tone: input.tone,
    slide_range: input.slideRange,
    template_id: input.templateId,
    narrative_intent: input.prompt,
    source_content: {
      type: "structured_research",
      sections,
      raw_text: rawText,
    },
    branding: input.brandFooter ? { footer_text: input.brandFooter } : {},
    constraints: {
      must_include: input.mustInclude ?? [],
      must_avoid: input.mustAvoid ?? [],
    },
  };
}

// ── helpers ──────────────────────────────────────────────────────────

function detectDeckType(prompt: string, inputs: Record<string, unknown>): string {
  const text = [prompt, JSON.stringify(inputs ?? {})].join(" ").slice(0, 4000);
  for (const signal of DECK_TYPE_SIGNALS) {
    if (signal.keywords.test(text)) return signal.deck_type;
  }
  return "general";
}

function collectRawText(inputs: Record<string, unknown>): string {
  const parts: string[] = [];

  const visit = (value: unknown, depth = 0): void => {
    if (depth > 4 || value == null) return;
    if (typeof value === "string") {
      parts.push(value);
      return;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      parts.push(String(value));
      return;
    }
    if (Array.isArray(value)) {
      for (const v of value) visit(v, depth + 1);
      return;
    }
    if (typeof value === "object") {
      for (const v of Object.values(value as Record<string, unknown>)) visit(v, depth + 1);
    }
  };

  for (const v of Object.values(inputs ?? {})) visit(v);
  return parts.join("\n\n").slice(0, 12_000);
}

function parseSectionsForDeckType(
  rawText: string,
  deckType: string,
): Record<string, string> {
  const sectionHeaders = SECTIONS_BY_DECK_TYPE[deckType] ?? [];
  if (!sectionHeaders.length || !rawText.trim()) return {};

  // Best-effort: split on lines that look like a header — one of the
  // expected names, optionally prefixed by `#`/`##` markdown markers.
  // Fall back to "" for any header we can't find rather than omitting.
  const headerPattern = sectionHeaders
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const splitRe = new RegExp(`^[#\\s]*((?:${headerPattern}))[:\\s]*$`, "im");

  const result: Record<string, string> = {};

  // Walk through the text, collecting chunks under each header.
  const lines = rawText.split(/\r?\n/);
  let currentHeader: string | null = null;
  let buf: string[] = [];

  const commit = () => {
    if (currentHeader) {
      const key = currentHeader.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      result[key] = buf.join("\n").trim();
      buf = [];
    }
  };

  for (const line of lines) {
    const m = line.match(splitRe);
    if (m) {
      commit();
      currentHeader = m[1];
    } else if (currentHeader) {
      buf.push(line);
    }
  }
  commit();

  return result;
}
