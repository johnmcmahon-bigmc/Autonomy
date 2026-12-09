// Edge-function-only profile builder.
//
// Replaces the Python profiler service. The original design rendered
// each layout via LibreOffice and ran dynamic text-wrap probing for
// pixel-accurate character limits. That required a separate container
// (Fly.io) which we've decided isn't worth the operational footprint.
//
// This version does everything in Deno using:
//
//   1. Static geometry — already extracted by parse.ts. Placeholder
//      width/height in EMU + an inferred font size give an estimated
//      `max_chars_one_line` and a `wrap_risk` band.
//
//   2. Claude classification — a single tool-use call sends a compact
//      text description of every layout and gets back the archetype,
//      friendly label, use_when/avoid_when, and per-deck-type fit
//      scores. No images, so accuracy is lower than vision-based
//      classification but the validator and human override layer
//      compensate.
//
//   3. Gap detection — pure function over the classified layouts.
//
// Result is a TemplateProfile that the v2 generation pipeline reads
// the same way it read the Python profile. Schema unchanged.

import type { ParsedMetadata, Placeholder } from "./schema.ts";
import {
  type DeckTypeGap,
  type LayoutProfile,
  type PlaceholderConstraint,
  type TemplateProfile,
} from "./profile-schema.ts";

const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";
// Sonnet 4.6 — the latest available Sonnet. For pure text-classification
// of layout structure Haiku would be cheaper but the classification needs
// nuance (e.g. spotting that a title-only layout is a section divider vs
// a cover) that Haiku gets wrong frequently enough to be worse value.
const CLASSIFY_MODEL = "claude-sonnet-4-6";

const EMU_PER_INCH = 914400;
const POINTS_PER_INCH = 72;
const DEFAULT_SLIDE_WIDTH_EMU = 9_144_000; // 10" widescreen default

// PRD §1.5 archetype taxonomy.
const ARCHETYPES = [
  "cover", "section_divider", "stat_callout", "pull_quote",
  "title_with_bullets", "side_image_with_text", "two_column_compare",
  "three_column_compare", "three_image_grid", "full_bleed_image",
  "agenda", "chart_placeholder", "table_placeholder", "blank_canvas",
  "closing",
] as const;

// ── Build full profile from parsed metadata ───────────────────────────

export interface BuildProfileInput {
  parsed: ParsedMetadata;
  templateName: string;
  anthropicApiKey: string;
}

export async function buildProfile(input: BuildProfileInput): Promise<TemplateProfile> {
  const { parsed, templateName, anthropicApiKey } = input;

  // 1. Per-placeholder constraint estimation
  const layoutsWithConstraints: LayoutProfile[] = parsed.layouts.map((layout) => ({
    layout_id: layout.id,
    source_file: layout.file,
    original_name: layout.name,
    archetype: "unknown",
    secondary_archetypes: [],
    archetype_confidence: 0,
    friendly_label: "",
    use_when: [],
    avoid_when: [],
    fit_for_archetypes: {},
    placeholders: layout.placeholders.map((p) => buildPlaceholderConstraint(p, parsed.slide_width_emu)),
    has_image_placeholder: layout.has_image_placeholder,
    constraints: [],
    thumbnail_storage_path: layout.thumbnail_storage_path,
  }));

  // 2. Classification via Claude — single batched call for the whole template
  const classified = await classifyLayouts(
    layoutsWithConstraints,
    parsed.theme,
    anthropicApiKey,
    templateName,
  );

  // 3. Gap detection
  const deck_type_gaps = detectGaps(classified);

  return {
    profiler_version: "2.0-edge",
    template_name: templateName,
    slide_width_emu: parsed.slide_width_emu,
    slide_height_emu: parsed.slide_height_emu,
    theme: parsed.theme,
    layouts: classified,
    deck_type_gaps,
  };
}

// ── Geometry → character-limit estimation ─────────────────────────────

function buildPlaceholderConstraint(
  p: Placeholder,
  slideWidthEmu: number,
): PlaceholderConstraint {
  const isImage = p.type === "pic" || p.type === "clipArt";
  const fallbackWidth = (slideWidthEmu || DEFAULT_SLIDE_WIDTH_EMU) * 0.8;

  const width_emu = p.width_emu ?? Math.round(fallbackWidth);
  const height_emu = p.height_emu ?? estimateHeightEmu(p.type);
  const left_emu = p.left_emu ?? Math.round((slideWidthEmu - width_emu) / 2);
  const top_emu = p.top_emu ?? 0;

  const font_size_pt = p.font_size_pt ?? defaultFontSize(p.type);

  // Image placeholders don't get char limits — just aspect ratio.
  if (isImage) {
    return {
      idx: p.idx,
      type: p.type,
      name: p.name,
      geometry: { left_emu, top_emu, width_emu, height_emu },
      font_size_pt: null,
      max_chars_one_line: null,
      max_chars_two_lines: null,
      wrap_risk: "unknown",
      aspect_ratio: width_emu > 0 && height_emu > 0 ? width_emu / height_emu : null,
      pixel_width: null,
      pixel_height: null,
    };
  }

  // Width in points = width_emu / 914400 × 72.
  const width_pt = (width_emu / EMU_PER_INCH) * POINTS_PER_INCH;
  const height_pt = (height_emu / EMU_PER_INCH) * POINTS_PER_INCH;

  // Average proportional-font character width is ~0.55 × font size for
  // mixed-case prose. Title-case strings run a touch wider; we're being
  // conservative to keep the validator from green-lighting edge cases
  // that would actually wrap.
  const charsPerLine = Math.max(1, Math.floor(width_pt / (font_size_pt * 0.55)));

  // Lines of capacity = height / line-height (1.4× font size).
  const linesCapacity = Math.max(1, Math.floor(height_pt / (font_size_pt * 1.4)));

  const max_chars_one_line = charsPerLine;
  const max_chars_two_lines = Math.min(charsPerLine * 2, charsPerLine + Math.floor(charsPerLine * 0.9));

  // Wrap risk band — the lower the capacity, the higher the risk that a
  // generation step writes text the layout can't hold.
  let wrap_risk: PlaceholderConstraint["wrap_risk"] = "low";
  if (linesCapacity < 1.5) wrap_risk = "high";
  else if (charsPerLine < 30) wrap_risk = "high";
  else if (charsPerLine < 50) wrap_risk = "medium";

  return {
    idx: p.idx,
    type: p.type,
    name: p.name,
    geometry: { left_emu, top_emu, width_emu, height_emu },
    font_size_pt,
    max_chars_one_line,
    max_chars_two_lines,
    wrap_risk,
    aspect_ratio: null,
    pixel_width: null,
    pixel_height: null,
  };
}

function defaultFontSize(type: string | null): number {
  switch (type) {
    case "ctrTitle": return 48;
    case "title": return 36;
    case "subTitle": return 24;
    case "body":
    case "obj": return 18;
    case "ftr":
    case "sldNum":
    case "dt": return 12;
    default: return 18;
  }
}

function estimateHeightEmu(type: string | null): number {
  // Reasonable defaults when geometry is missing — generous so the char
  // limit math doesn't artificially constrain the validator.
  switch (type) {
    case "ctrTitle":
    case "title": return 1_200_000;  // ~1.3"
    case "subTitle": return 800_000;
    case "body":
    case "obj": return 4_000_000;     // ~4.4"
    case "ftr":
    case "sldNum":
    case "dt": return 400_000;
    default: return 2_000_000;
  }
}

// ── Claude classification (text-only) ─────────────────────────────────

async function classifyLayouts(
  layouts: LayoutProfile[],
  theme: ParsedMetadata["theme"],
  anthropicApiKey: string,
  templateName: string,
): Promise<LayoutProfile[]> {
  if (layouts.length === 0) return layouts;
  if (!anthropicApiKey) {
    // No key available — leave layouts unclassified. UI will flag them
    // as 'needs review' and the human override layer can fill them in.
    return layouts;
  }

  const description = layouts.map((l) => describeLayout(l)).join("\n\n");
  const themeLine = `Theme: major font ${theme.major_font ?? "?"}, minor font ${theme.minor_font ?? "?"}, ${theme.colors.length} colour stops`;

  const systemPrompt = `You classify PowerPoint layouts into a fixed taxonomy. You receive structured descriptions of each layout's placeholders (idx, type, geometry as fraction of slide, image placeholders) and assign:

- archetype: one of [${ARCHETYPES.join(", ")}]
- archetype_confidence: 0.0–1.0 — how sure you are. Use <0.7 only when the layout is genuinely ambiguous.
- friendly_label: 2–4 words a marketer would use ("Big stat", "Two-column comparison")
- use_when: 1–3 short prose hints on when this layout is the right pick
- avoid_when: 1–2 short prose hints on when it's the wrong pick
- fit_for_archetypes: a sparse map from each of the 15 archetypes → 0.0–1.0 score for how well this layout substitutes when the named archetype is needed (only include scores ≥ 0.3 to keep it sparse)

Be decisive. Confidence below 0.7 should be rare — only when truly ambiguous. Do not classify image-only layouts as covers unless they have a title placeholder.`;

  const userPrompt = `Template: ${templateName}\n${themeLine}\nSlide aspect: ${theme.colors.length > 0 ? "branded" : "default"}\n\n${description}`;

  const tools = [{
    name: "submit_classifications",
    description: "Submit classifications for every layout in order.",
    input_schema: {
      type: "object",
      properties: {
        classifications: {
          type: "array",
          items: {
            type: "object",
            properties: {
              layout_id: { type: "string" },
              archetype: { type: "string", enum: [...ARCHETYPES, "unknown"] },
              archetype_confidence: { type: "number", minimum: 0, maximum: 1 },
              secondary_archetypes: { type: "array", items: { type: "string" } },
              friendly_label: { type: "string" },
              use_when: { type: "array", items: { type: "string" } },
              avoid_when: { type: "array", items: { type: "string" } },
              fit_for_archetypes: {
                type: "object",
                additionalProperties: { type: "number", minimum: 0, maximum: 1 },
              },
            },
            required: ["layout_id", "archetype", "archetype_confidence", "friendly_label"],
          },
        },
      },
      required: ["classifications"],
    },
  }];

  const resp = await fetch(ANTHROPIC_API, {
    method: "POST",
    headers: {
      "x-api-key": anthropicApiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: CLASSIFY_MODEL,
      max_tokens: 4096,
      tools,
      tool_choice: { type: "tool", name: "submit_classifications" },
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!resp.ok) {
    const body = await resp.text().catch(() => "");
    throw new Error(`Claude classification HTTP ${resp.status}: ${body.slice(0, 500)}`);
  }

  const json = await resp.json();
  const toolUse = (json.content ?? []).find((c: { type: string }) => c.type === "tool_use");
  if (!toolUse) {
    throw new Error("Claude classification: no tool_use block in response");
  }

  const classifications = (toolUse.input?.classifications ?? []) as Array<{
    layout_id: string;
    archetype: string;
    archetype_confidence: number;
    secondary_archetypes?: string[];
    friendly_label: string;
    use_when?: string[];
    avoid_when?: string[];
    fit_for_archetypes?: Record<string, number>;
  }>;

  const byId = new Map(classifications.map((c) => [c.layout_id, c]));

  return layouts.map((l) => {
    const c = byId.get(l.layout_id);
    if (!c) return l;
    return {
      ...l,
      archetype: c.archetype,
      archetype_confidence: c.archetype_confidence,
      secondary_archetypes: c.secondary_archetypes ?? [],
      friendly_label: c.friendly_label,
      use_when: c.use_when ?? [],
      avoid_when: c.avoid_when ?? [],
      fit_for_archetypes: c.fit_for_archetypes ?? {},
    };
  });
}

function describeLayout(l: LayoutProfile): string {
  const phLines = l.placeholders.map((p) => {
    const fracW = (p.geometry.width_emu / DEFAULT_SLIDE_WIDTH_EMU * 100).toFixed(0);
    const isText = p.max_chars_one_line != null;
    const sizeNote = isText
      ? `~${p.max_chars_one_line}c/line, ${p.font_size_pt ?? "?"}pt, ${p.wrap_risk} wrap risk`
      : `image (aspect ${p.aspect_ratio?.toFixed(2) ?? "?"})`;
    return `  - idx=${p.idx} type=${p.type ?? "?"} name="${p.name ?? ""}" w=${fracW}% ${sizeNote}`;
  }).join("\n");

  return `Layout ${l.layout_id} "${l.original_name}"${l.has_image_placeholder ? " [image-capable]" : ""}:\n${phLines}`;
}

// ── Gap detection ─────────────────────────────────────────────────────

const REQUIRED_ARCHETYPES_BY_DECK: Record<string, string[]> = {
  competitive_intelligence: ["cover", "two_column_compare", "three_column_compare", "stat_callout", "closing"],
  board_update: ["cover", "agenda", "stat_callout", "chart_placeholder", "closing"],
  weekly_operating_review: ["cover", "stat_callout", "three_column_compare", "table_placeholder", "closing"],
  customer_qbr: ["cover", "agenda", "stat_callout", "side_image_with_text", "closing"],
  product_launch: ["cover", "full_bleed_image", "side_image_with_text", "three_image_grid", "closing"],
  sales_enablement: ["cover", "side_image_with_text", "two_column_compare", "pull_quote", "closing"],
  general: ["cover", "title_with_bullets", "closing"],
};

function detectGaps(layouts: LayoutProfile[]): DeckTypeGap[] {
  const presentArchetypes = new Set<string>();
  for (const l of layouts) {
    if (l.archetype && l.archetype !== "unknown") presentArchetypes.add(l.archetype);
    for (const sec of l.secondary_archetypes) presentArchetypes.add(sec);
    for (const [arch, score] of Object.entries(l.fit_for_archetypes)) {
      if (score >= 0.6) presentArchetypes.add(arch);
    }
  }

  const result: DeckTypeGap[] = [];
  for (const [deckType, required] of Object.entries(REQUIRED_ARCHETYPES_BY_DECK)) {
    const missing = required.filter((a) => !presentArchetypes.has(a));
    const fit_score = (required.length - missing.length) / required.length;
    result.push({
      deck_type: deckType,
      missing,
      fit_score,
      gaps: missing.map((m) => ({
        missing_archetype: m,
        severity: criticalArchetype(m) ? "block" : "warn",
        fallback: suggestFallback(m, presentArchetypes),
      })),
    });
  }
  return result;
}

function criticalArchetype(arch: string): boolean {
  // Cover and closing are structurally important — every deck needs them.
  return arch === "cover" || arch === "closing";
}

function suggestFallback(missing: string, present: Set<string>): string {
  const fallbacks: Record<string, string[]> = {
    chart_placeholder: ["stat_callout", "blank_canvas"],
    table_placeholder: ["stat_callout", "title_with_bullets", "blank_canvas"],
    three_column_compare: ["two_column_compare", "title_with_bullets"],
    two_column_compare: ["three_column_compare", "title_with_bullets"],
    three_image_grid: ["full_bleed_image", "side_image_with_text"],
    full_bleed_image: ["side_image_with_text", "three_image_grid"],
    side_image_with_text: ["full_bleed_image", "title_with_bullets"],
    pull_quote: ["stat_callout", "title_with_bullets"],
    stat_callout: ["pull_quote", "title_with_bullets"],
    section_divider: ["cover", "blank_canvas"],
    agenda: ["title_with_bullets"],
    cover: ["section_divider", "blank_canvas"],
    closing: ["cover", "blank_canvas"],
  };
  for (const candidate of fallbacks[missing] ?? []) {
    if (present.has(candidate)) return candidate;
  }
  return "blank_canvas";
}
