// Zod schemas for the PPTX generation pipeline.
//
// Shared by:
//  - `pptx-template-upload` edge function (writes ParsedMetadata to
//    `pptx_template_versions.parsed_metadata`).
//  - `pptx-generate` edge function (reads ParsedMetadata, validates
//    Claude's DeckPlan response, parses its own PptxGenerateRequest).
//  - (later) the client hook `usePptxTemplates` re-uses the *types* only
//    via a thin re-export — the runtime Zod validators stay server-side
//    so we never ship the package to the browser bundle.
//
// Every shape below tracks PRD §6.5 / §7.3 verbatim unless reconciled
// with the codebase reality (captured in the adjacent plan file).

import { z } from "https://esm.sh/zod@3.22.4";

// ── Parsed template metadata ──────────────────────────────────────────

export const ThemeColorSchema = z.object({
  name: z.string(),
  hex: z.string().regex(/^[0-9A-Fa-f]{6}$/),
});

export const PlaceholderSchema = z.object({
  idx: z.string(),                  // OOXML placeholder idx (string — "0", "1", ...)
  type: z.string().nullable(),      // "title" | "body" | "pic" | ... or null
  name: z.string().nullable(),      // human name from `p:nvSpPr/p:cNvPr/@name`
  // Geometry from `<a:xfrm>` on the layout's `<p:sp>`. Often missing from
  // layouts because shapes inherit position from the master — null in that
  // case, and the profile builder falls back to slide-wide defaults.
  left_emu: z.number().int().nullable().default(null),
  top_emu: z.number().int().nullable().default(null),
  width_emu: z.number().int().nullable().default(null),
  height_emu: z.number().int().nullable().default(null),
  // Default font size from `<a:defRPr sz="...">` on the placeholder's
  // text body list-style. Stored in points. Null if unspecified — also
  // common, since size is usually inherited from the master.
  font_size_pt: z.number().nullable().default(null),
});

export const LayoutSchema = z.object({
  id: z.string(),                   // layout rId (stable across clones)
  file: z.string(),                 // e.g. "ppt/slideLayouts/slideLayout1.xml"
  name: z.string(),                 // OOXML layout `@name`
  placeholders: z.array(PlaceholderSchema),
  has_image_placeholder: z.boolean(),
  thumbnail_storage_path: z.string().nullable(),
});

export const ParsedMetadataSchema = z.object({
  slide_width_emu: z.number().int(),
  slide_height_emu: z.number().int(),
  theme: z.object({
    major_font: z.string().nullable(),
    minor_font: z.string().nullable(),
    colors: z.array(ThemeColorSchema),
  }),
  layouts: z.array(LayoutSchema),
  thumbnail_status: z.enum(["pending", "done", "skipped"]).default("pending"),
});

export type ThemeColor = z.infer<typeof ThemeColorSchema>;
export type Placeholder = z.infer<typeof PlaceholderSchema>;
export type Layout = z.infer<typeof LayoutSchema>;
export type ParsedMetadata = z.infer<typeof ParsedMetadataSchema>;

// ── Deck plan (Claude's structured output) ────────────────────────────
//
// Claude returns an array of slide instructions, one per slide. Each slide
// pins a `layoutId` from the ParsedMetadata layout index, then a map
// `placeholders[idx] → content`. `content` is one of:
//
//   { kind: 'string', text }
//   { kind: 'list',   items }
//   { kind: 'image',  imageRef }    ← imageRef indexes `images[]` on the request
//
// The populator resolves by `idx` against the layout's placeholder list,
// so any `idx` not present in the chosen layout is ignored (and flagged
// during validation).

export const StringContentSchema = z.object({
  kind: z.literal("string"),
  text: z.string(),
});

export const ListContentSchema = z.object({
  kind: z.literal("list"),
  items: z.array(z.string()).min(1).max(20),
});

export const ImageContentSchema = z.object({
  kind: z.literal("image"),
  imageRef: z.number().int().nonnegative(),     // index into request.images[]
});

export const PlaceholderContentSchema = z.discriminatedUnion("kind", [
  StringContentSchema,
  ListContentSchema,
  ImageContentSchema,
]);

export const SlidePlanSchema = z.object({
  layoutId: z.string(),
  notes: z.string().optional(),                 // private rationale (debug only)
  speakerNotes: z.string().optional(),          // stamped into slide notes
  placeholders: z.record(z.string(), PlaceholderContentSchema),
});

export const DeckPlanSchema = z.object({
  title: z.string(),
  slides: z.array(SlidePlanSchema).min(1).max(40),
});

export type StringContent = z.infer<typeof StringContentSchema>;
export type ListContent = z.infer<typeof ListContentSchema>;
export type ImageContent = z.infer<typeof ImageContentSchema>;
export type PlaceholderContent = z.infer<typeof PlaceholderContentSchema>;
export type SlidePlan = z.infer<typeof SlidePlanSchema>;
export type DeckPlan = z.infer<typeof DeckPlanSchema>;

// ── Generate request (client → pptx-generate) ─────────────────────────

export const PptxImageInputSchema = z.object({
  url: z.string().url(),
  caption: z.string().optional(),
  preferredPlacement: z.string().optional(),    // e.g. "hero" | "inline"
});

export const PptxGenerateRequestSchema = z.object({
  templateVersionId: z.string().uuid(),
  prompt: z.string().min(1),
  audience: z.string().optional(),
  tone: z.string().optional(),
  slideRange: z.object({
    min: z.number().int().min(1).max(40),
    max: z.number().int().min(1).max(40),
  }).refine((r) => r.min <= r.max, {
    message: "slideRange.min must be <= slideRange.max",
  }),
  inputs: z.record(z.string(), z.unknown()).default({}),
  images: z.array(PptxImageInputSchema).max(10).default([]),
  starExecutionId: z.string().uuid().optional(),
  orgId: z.string().uuid(),
  signedUrlExpirySeconds: z.number().int().min(60).max(604800).optional(),
  // Output naming — see pptx-generate-v2 buildDownloadFilename() for the
  // supported pattern variables ({{star.name}}, {{week}}, {{date}}, etc.)
  starName: z.string().optional(),
  filenamePattern: z.string().optional(),
});

export type PptxImageInput = z.infer<typeof PptxImageInputSchema>;
export type PptxGenerateRequest = z.infer<typeof PptxGenerateRequestSchema>;
