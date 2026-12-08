import { z } from "https://esm.sh/zod@3.22.4";

// ── Placeholder constraints (from profiler dynamic probing) ───────────

export const PlaceholderGeometrySchema = z.object({
  left_emu: z.number().int(),
  top_emu: z.number().int(),
  width_emu: z.number().int(),
  height_emu: z.number().int(),
});

export const PlaceholderConstraintSchema = z.object({
  idx: z.string(),
  type: z.string().nullable(),
  name: z.string().nullable(),
  geometry: PlaceholderGeometrySchema,
  font_size_pt: z.number().nullable().default(null),
  max_chars_one_line: z.number().int().nullable().default(null),
  max_chars_two_lines: z.number().int().nullable().default(null),
  wrap_risk: z.enum(["high", "medium", "low", "unknown"]).default("unknown"),
  aspect_ratio: z.number().nullable().default(null),
  pixel_width: z.number().int().nullable().default(null),
  pixel_height: z.number().int().nullable().default(null),
});

// ── Layout profile (per layout classification) ────────────────────────

export const LayoutProfileSchema = z.object({
  layout_id: z.string(),
  source_file: z.string(),
  original_name: z.string(),
  archetype: z.string().default("unknown"),
  secondary_archetypes: z.array(z.string()).default([]),
  archetype_confidence: z.number().min(0).max(1).default(0),
  friendly_label: z.string().default(""),
  use_when: z.array(z.string()).default([]),
  avoid_when: z.array(z.string()).default([]),
  fit_for_archetypes: z.record(z.string(), z.number()).default({}),
  placeholders: z.array(PlaceholderConstraintSchema).default([]),
  has_image_placeholder: z.boolean().default(false),
  constraints: z.array(z.string()).default([]),
  thumbnail_storage_path: z.string().nullable().default(null),
});

// ── Gap analysis ──────────────────────────────────────────────────────

export const GapEntrySchema = z.object({
  missing_archetype: z.string(),
  severity: z.enum(["warn", "block"]),
  fallback: z.string().default(""),
});

export const DeckTypeGapSchema = z.object({
  deck_type: z.string(),
  missing: z.array(z.string()).default([]),
  fit_score: z.number().min(0).max(1).default(0),
  gaps: z.array(GapEntrySchema).default([]),
});

// ── Theme ─────────────────────────────────────────────────────────────

export const ThemeInfoSchema = z.object({
  major_font: z.string().nullable().default(null),
  minor_font: z.string().nullable().default(null),
  colors: z.array(z.object({ name: z.string(), hex: z.string() })).default([]),
});

// ── Full template profile ─────────────────────────────────────────────

export const TemplateProfileSchema = z.object({
  profiler_version: z.string().default("1.0"),
  template_name: z.string().default(""),
  slide_width_emu: z.number().int().default(0),
  slide_height_emu: z.number().int().default(0),
  theme: ThemeInfoSchema.default({}),
  layouts: z.array(LayoutProfileSchema).default([]),
  deck_type_gaps: z.array(DeckTypeGapSchema).default([]),
});

// ── Type exports ──────────────────────────────────────────────────────

export type PlaceholderGeometry = z.infer<typeof PlaceholderGeometrySchema>;
export type PlaceholderConstraint = z.infer<typeof PlaceholderConstraintSchema>;
export type LayoutProfile = z.infer<typeof LayoutProfileSchema>;
export type GapEntry = z.infer<typeof GapEntrySchema>;
export type DeckTypeGap = z.infer<typeof DeckTypeGapSchema>;
export type ThemeInfo = z.infer<typeof ThemeInfoSchema>;
export type TemplateProfile = z.infer<typeof TemplateProfileSchema>;

// ── Deck type taxonomy ────────────────────────────────────────────────

export const DECK_TYPES = [
  "competitive_intelligence",
  "board_update",
  "weekly_operating_review",
  "customer_qbr",
  "product_launch",
  "sales_enablement",
  "general",
] as const;

export type DeckType = (typeof DECK_TYPES)[number];

// ── v2 pipeline schemas ───────────────────────────────────────────────

export const NarrativeSlidePlanSchema = z.object({
  position: z.number().int().min(1),
  intent: z.string(),
  narrative_role: z.enum([
    "hook", "frame", "evidence", "tension", "resolution", "action", "close",
  ]),
  headline: z.string(),
  support: z.string().nullable().default(null),
  evidence: z.string().nullable().default(null),
  visual_requirement: z.enum([
    "hero_photo", "stat", "quote", "list", "image_grid", "none",
  ]).default("none"),
  density: z.enum(["sparse", "balanced", "dense"]).default("balanced"),
});

export const NarrativePlanSchema = z.object({
  title: z.string(),
  narrative_arc: z.array(z.string()).default([]),
  slides: z.array(NarrativeSlidePlanSchema).min(1).max(40),
});

export const ManifestPlaceholderSchema = z.object({
  value: z.string(),
  char_count: z.number().int(),
  kind: z.enum(["string", "list", "image"]).default("string"),
  items: z.array(z.string()).optional(),
  image_ref: z.number().int().optional(),
});

export const ManifestSlideSchema = z.object({
  position: z.number().int().min(1),
  layout_id: z.string(),
  source_slide_file: z.string(),
  placeholders: z.record(z.string(), ManifestPlaceholderSchema),
  rationale: z.string().default(""),
  warnings: z.array(z.string()).default([]),
  speaker_notes: z.string().optional(),
});

export const SlideManifestSchema = z.object({
  title: z.string(),
  slides: z.array(ManifestSlideSchema).min(1).max(40),
});

export const ContentBriefSchema = z.object({
  brief_id: z.string().optional(),
  deck_type: z.string().default("general"),
  audience: z.string().optional(),
  tone: z.string().optional(),
  slide_range: z.object({
    min: z.number().int().min(1).max(40),
    max: z.number().int().min(1).max(40),
  }),
  template_id: z.string(),
  narrative_intent: z.string(),
  source_content: z.object({
    type: z.string().default("structured_research"),
    sections: z.record(z.string(), z.string()).default({}),
    raw_text: z.string().default(""),
  }),
  branding: z.object({
    footer_text: z.string().optional(),
  }).default({}),
  constraints: z.object({
    must_include: z.array(z.string()).default([]),
    must_avoid: z.array(z.string()).default([]),
  }).default({}),
});

export type NarrativeSlidePlan = z.infer<typeof NarrativeSlidePlanSchema>;
export type NarrativePlan = z.infer<typeof NarrativePlanSchema>;
export type ManifestPlaceholder = z.infer<typeof ManifestPlaceholderSchema>;
export type ManifestSlide = z.infer<typeof ManifestSlideSchema>;
export type SlideManifest = z.infer<typeof SlideManifestSchema>;
export type ContentBrief = z.infer<typeof ContentBriefSchema>;
