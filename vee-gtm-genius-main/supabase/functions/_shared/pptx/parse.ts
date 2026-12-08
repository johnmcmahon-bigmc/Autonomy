// PPTX template parser — `bytes: Uint8Array → ParsedMetadata`.
//
// Unzips the archive and walks the OOXML graph from the presentation
// down to every slide layout the template exposes:
//
//   ppt/presentation.xml             slide dimensions (EMU)
//   ppt/_rels/presentation.xml.rels  references the slide masters
//   ppt/slideMasters/slideMasterN.xml.rels  references the layouts that master owns
//   ppt/slideLayouts/slideLayoutN.xml  per-layout placeholder index
//   ppt/theme/theme1.xml             major/minor fonts + colour scheme
//
// Layouts are NOT referenced from `presentation.xml.rels` — that file
// only points at slide masters and slides. Each slide master then
// enumerates its layouts in its own rels file. (Reading layouts straight
// from `presentation.xml.rels` always returned zero, which is what made
// every multi-layout deck collapse to the synthetic Blank fallback.)
//
// The layout `id` we hand back is the layout file basename
// (e.g. "slideLayout5"), which is globally unique across masters within
// a deck. `populate.ts` resolves it via `layoutById` when Claude tells
// it "use layoutId X".
//
// Pure function: no fetch, no env, no storage — takes bytes in, returns
// the validated ParsedMetadata. Callers (pptx-template-upload) are
// responsible for persisting the result.

import { XMLParser } from "https://esm.sh/fast-xml-parser@4.3.6";

import { unpack, readText } from "./zip.ts";
import {
  ParsedMetadataSchema,
  type Layout,
  type ParsedMetadata,
  type Placeholder,
  type ThemeColor,
} from "./schema.ts";

// One parser instance re-used across calls. `attributeNamePrefix: "@_"`
// is the fast-xml-parser default for attributes; we keep namespaces in
// the tag names (so `<p:sp>` stays `"p:sp"`) to match the OOXML docs.
//
// NB: fast-xml-parser's `jpath` includes namespace prefixes — e.g.
// `p:sldLayout.p:cSld.p:spTree.p:sp`, NOT `sldLayout.cSld.spTree.sp`. The
// isArray predicate has to account for that or a layout with exactly one
// shape collapses to an object and every `.map(...)` over it throws.
const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  // Suppress entity expansion — not a real risk for OOXML but cheap safety.
  processEntities: false,
  // Treat repeated children (like multiple <p:sp>) as arrays consistently
  // so the parser never has to branch on `Array.isArray`. We additionally
  // normalise via `toArray(...)` below as a belt-and-braces guard.
  isArray: (_name, jpath) =>
    /(?:\.Relationship|\.p:spTree\.p:sp|\.p:sldLayoutIdLst\.p:sldLayoutId|\.a:clrScheme\..*|\.Override|\.Default)$/.test(jpath),
});

// Normalise "maybe array / maybe object / maybe undefined" into an array.
// fast-xml-parser returns a bare object (not a 1-element array) whenever
// an element appears exactly once unless isArray matched — see comment above.
function toArray<T>(x: T | T[] | undefined | null): T[] {
  if (x == null) return [];
  return Array.isArray(x) ? x : [x];
}

/** Decode the five XML named entities (and basic numeric refs). Sufficient
 *  for short attribute strings like layout names — we deliberately don't
 *  pull in a full HTML decoder. */
function decodeXmlEntities(s: string): string {
  return s
    .replace(/&#x([0-9A-Fa-f]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&"); // last so we don't double-decode "&amp;lt;"
}

/**
 * Resolve an OOXML Relationship `@_Target` (which is relative to the
 * directory containing the rels file) into a full archive path.
 *
 * - Absolute targets (`/foo/bar`) become `foo/bar`.
 * - Relative targets join against `baseDir` and collapse any `..` segments.
 *
 * Example: a master at `ppt/slideMasters/slideMaster1.xml` references
 * `../slideLayouts/slideLayout1.xml`; with `baseDir = "ppt/slideMasters/"`
 * this returns `ppt/slideLayouts/slideLayout1.xml`.
 */
function normaliseRelPath(target: string | undefined, baseDir: string): string | null {
  if (!target) return null;
  if (target.startsWith("/")) return target.slice(1);
  const segments = `${baseDir}${target}`.split("/");
  const out: string[] = [];
  for (const seg of segments) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      out.pop();
      continue;
    }
    out.push(seg);
  }
  return out.join("/");
}

export function parsePptx(bytes: Uint8Array): ParsedMetadata {
  const fs = unpack(bytes);

  // ── presentation.xml: slide dimensions ────────────────────────────
  const presentationDoc = xml.parse(readText(fs, "ppt/presentation.xml"));
  const sldSize = presentationDoc?.["p:presentation"]?.["p:sldSz"] ?? {};
  const slide_width_emu = Number(sldSize["@_cx"] ?? 0);
  const slide_height_emu = Number(sldSize["@_cy"] ?? 0);

  // ── walk presentation → slide masters → layouts ──────────────────
  // Standard OOXML structure: `presentation.xml.rels` references slide
  // masters (and slides), NOT layouts directly. Each slide master then
  // owns its own rels file under `ppt/slideMasters/_rels/slideMasterN.xml.rels`
  // which lists every slideLayout that master exposes. Reading layouts
  // from `presentation.xml.rels` returns zero relationships of type
  // .../slideLayout, which is what made every multi-layout template fall
  // back to the single synthetic "Blank Layout" below.
  const presRelsDoc = xml.parse(readText(fs, "ppt/_rels/presentation.xml.rels"));
  const presRels = toArray<Record<string, string>>(presRelsDoc?.Relationships?.Relationship);
  const masterTargets = presRels
    .filter((r) => (r["@_Type"] ?? "").endsWith("/slideMaster"))
    .map((r) => normaliseRelPath(r["@_Target"], "ppt/"))
    .filter((p): p is string => !!p && !!fs[p]);

  // Aggregate every layout relationship across all masters. Most decks
  // ship one master, but some corporate templates split into multiple
  // (e.g. light/dark variants) and we want layouts from all of them.
  const layoutRels: Array<Record<string, string>> = [];
  const seenTargets = new Set<string>();
  for (const masterPath of masterTargets) {
    // master at `ppt/slideMasters/slideMaster1.xml` → rels at
    // `ppt/slideMasters/_rels/slideMaster1.xml.rels`. Layout targets
    // inside that rels file are relative to the master's own directory.
    const masterDir = masterPath.slice(0, masterPath.lastIndexOf("/"));
    const masterRelsPath = `${masterDir}/_rels/${masterPath.slice(masterDir.length + 1)}.rels`;
    if (!fs[masterRelsPath]) continue; // master without rels — skip silently
    const masterRelsDoc = xml.parse(readText(fs, masterRelsPath));
    const rels = toArray<Record<string, string>>(masterRelsDoc?.Relationships?.Relationship);
    for (const rel of rels) {
      if (!(rel["@_Type"] ?? "").endsWith("/slideLayout")) continue;
      const resolved = normaliseRelPath(rel["@_Target"], `${masterDir}/`);
      if (!resolved || seenTargets.has(resolved)) continue;
      seenTargets.add(resolved);
      layoutRels.push({ ...rel, "@_ResolvedTarget": resolved });
    }
  }

  // ── each layout: name + placeholders ─────────────────────────────
  let layouts: Layout[] = layoutRels
    .map((rel) => parseLayout(fs, rel))
    .filter((l): l is Layout => l !== null);

  // If the template has no layouts (e.g. blank company templates), create a
  // synthetic default layout that Claude can use. This layout has two
  // placeholders: idx=0 (title) and idx=1 (body). It won't render as
  // the user's branded master (no layout file to inherit from), but it
  // prevents upload rejection and lets the generation flow proceed.
  if (layouts.length === 0) {
    layouts = [{
      id: "synthetic-blank",
      file: "ppt/slideLayouts/slideLayout1.xml",
      name: "Blank Layout",
      placeholders: [
        {
          idx: "0", type: "title", name: "Title",
          left_emu: null, top_emu: null, width_emu: null, height_emu: null,
          font_size_pt: null,
        },
        {
          idx: "1", type: "body", name: "Content",
          left_emu: null, top_emu: null, width_emu: null, height_emu: null,
          font_size_pt: null,
        },
      ],
      has_image_placeholder: false,
      thumbnail_storage_path: null,
    }];
  }

  // ── theme1.xml: fonts + colour scheme ────────────────────────────
  const theme = parseTheme(fs);

  const raw: ParsedMetadata = {
    slide_width_emu,
    slide_height_emu,
    theme,
    layouts,
    thumbnail_status: "pending",
  };

  // Validate on the way out so bad templates fail parsing rather than
  // blowing up mid-generation later.
  return ParsedMetadataSchema.parse(raw);
}

// ── helpers ──────────────────────────────────────────────────────────

function parseLayout(
  fs: Record<string, Uint8Array>,
  rel: Record<string, string>,
): Layout | null {
  const rId = rel["@_Id"];
  // Caller resolves the target against the source rels file's directory and
  // stamps it onto `@_ResolvedTarget`. We trust that pre-resolved value so
  // this helper doesn't need to know whether it was reached from a slide
  // master (target relative to `ppt/slideMasters/`) or from somewhere else.
  const filePath = rel["@_ResolvedTarget"];
  if (!rId || !filePath) return null;
  const file = fs[filePath];
  if (!file) return null;

  // Derive a stable, deck-unique layout id from the file path basename
  // ("ppt/slideLayouts/slideLayout5.xml" → "slideLayout5"). rId values are
  // only unique *within a single master*, so two masters in the same deck
  // can both ship "rId3" — using the basename keeps `Layout.id` globally
  // unique so populate.ts's `layoutById` map never collides.
  const layoutId = filePath.split("/").pop()?.replace(/\.xml$/i, "") ?? rId;

  const doc = xml.parse(readText(fs, filePath));
  const layoutRoot = doc?.["p:sldLayout"] ?? {};
  // Layout names commonly contain `&` (e.g. "Title & Photo"). The XMLParser
  // is configured with `processEntities: false` for safety, so we decode
  // the named entities ourselves on the way out — keeps display strings
  // and the prompt context Claude sees both clean of `&amp;` artefacts.
  const name = decodeXmlEntities(String(layoutRoot?.["p:cSld"]?.["@_name"] ?? "Layout"));
  const spTree = layoutRoot?.["p:cSld"]?.["p:spTree"] ?? {};
  // A layout with exactly one shape collapses to an object unless the
  // parser's isArray matched — normalise defensively either way.
  const shapes = toArray<Record<string, unknown>>(spTree?.["p:sp"]);

  const placeholders: Placeholder[] = shapes
    .map((sp) => {
      const spRec = sp as Record<string, Record<string, unknown>>;
      const nvSpPr = spRec["p:nvSpPr"] ?? {};
      const nvPr = (nvSpPr["p:nvPr"] ?? {}) as Record<string, Record<string, string>>;
      const ph = nvPr["p:ph"];
      if (!ph) return null;
      const cNvPr = (nvSpPr["p:cNvPr"] ?? {}) as Record<string, string>;

      // Geometry — `<p:spPr><a:xfrm><a:off x cy/><a:ext cx cy/></a:xfrm></p:spPr>`.
      // Frequently absent on layouts because shapes inherit from the master;
      // we only populate the fields when explicitly present and let the
      // profile builder fall back to slide-wide defaults otherwise.
      const spPr = (spRec["p:spPr"] ?? {}) as Record<string, Record<string, string>>;
      const xfrm = (spPr["a:xfrm"] ?? {}) as Record<string, Record<string, string>>;
      const off = xfrm["a:off"] ?? {};
      const ext = xfrm["a:ext"] ?? {};
      const left_emu = off["@_x"] != null ? Number(off["@_x"]) : null;
      const top_emu = off["@_y"] != null ? Number(off["@_y"]) : null;
      const width_emu = ext["@_cx"] != null ? Number(ext["@_cx"]) : null;
      const height_emu = ext["@_cy"] != null ? Number(ext["@_cy"]) : null;

      // Font size — defRPr's `sz` is in 1/100ths of a point (3600 = 36pt).
      // Look on the placeholder's text body list-style level-1 paragraph.
      const txBody = (spRec["p:txBody"] ?? {}) as Record<string, Record<string, unknown>>;
      const lstStyle = (txBody["a:lstStyle"] ?? {}) as Record<string, Record<string, unknown>>;
      const lvl1pPr = (lstStyle["a:lvl1pPr"] ?? {}) as Record<string, Record<string, string>>;
      const defRPr = (lvl1pPr["a:defRPr"] ?? {}) as Record<string, string>;
      const fontHundredths = defRPr["@_sz"] != null ? Number(defRPr["@_sz"]) : NaN;
      const font_size_pt = Number.isFinite(fontHundredths) && fontHundredths > 0
        ? fontHundredths / 100
        : null;

      return {
        // OOXML defaults idx=0 when unspecified (the title placeholder).
        idx: String(ph["@_idx"] ?? "0"),
        type: ph["@_type"] ? String(ph["@_type"]) : null,
        name: cNvPr["@_name"] ? String(cNvPr["@_name"]) : null,
        left_emu: Number.isFinite(left_emu as number) ? (left_emu as number) : null,
        top_emu: Number.isFinite(top_emu as number) ? (top_emu as number) : null,
        width_emu: Number.isFinite(width_emu as number) ? (width_emu as number) : null,
        height_emu: Number.isFinite(height_emu as number) ? (height_emu as number) : null,
        font_size_pt,
      } satisfies Placeholder;
    })
    .filter((p): p is Placeholder => p !== null);

  const has_image_placeholder = placeholders.some(
    (p) => p.type === "pic" || p.type === "clipArt",
  );

  return {
    id: layoutId,
    file: filePath,
    name,
    placeholders,
    has_image_placeholder,
    thumbnail_storage_path: null,
  };
}

function parseTheme(fs: Record<string, Uint8Array>): ParsedMetadata["theme"] {
  // Not all templates have theme1 — degrade gracefully.
  const themePath = Object.keys(fs).find((p) => /^ppt\/theme\/theme\d+\.xml$/.test(p));
  if (!themePath) {
    return { major_font: null, minor_font: null, colors: [] };
  }
  const doc = xml.parse(readText(fs, themePath));
  const themeElements = doc?.["a:theme"]?.["a:themeElements"] ?? {};
  const fontScheme = themeElements?.["a:fontScheme"] ?? {};
  const major_font = fontScheme?.["a:majorFont"]?.["a:latin"]?.["@_typeface"] ?? null;
  const minor_font = fontScheme?.["a:minorFont"]?.["a:latin"]?.["@_typeface"] ?? null;

  const clrScheme = themeElements?.["a:clrScheme"] ?? {};
  // Colour-scheme children are <a:dk1>, <a:lt1>, <a:accent1>..<a:accent6> etc.
  // Each wraps an <a:srgbClr val="RRGGBB"/> or an <a:sysClr .../>.
  const colors: ThemeColor[] = [];
  for (const [key, value] of Object.entries(clrScheme)) {
    if (key.startsWith("@_") || typeof value !== "object" || value === null) continue;
    const v = value as Record<string, Record<string, string>>;
    const srgb = v["a:srgbClr"]?.["@_val"];
    const sys = v["a:sysClr"]?.["@_lastClr"] ?? v["a:sysClr"]?.["@_val"];
    const hex = srgb ?? sys;
    if (hex && /^[0-9A-Fa-f]{6}$/.test(hex)) {
      colors.push({ name: key, hex });
    }
  }

  return { major_font: major_font ? String(major_font) : null, minor_font: minor_font ? String(minor_font) : null, colors };
}
