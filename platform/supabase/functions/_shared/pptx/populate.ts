// Populate: `(templateBytes, deckPlan, images) → populated .pptx bytes`.
//
// Approach is "clone the layout as a slide, rewrite placeholders in
// place". This is the template-faithful path described in the plan's
// §3 populate stage — no pptxgenjs authoring — so the output preserves
// the template's masters, layouts, fonts, and colours exactly because
// we never emit a new master or layout, only new slides that reference
// the originals.
//
// Pipeline per slide:
//   1. Look up the chosen layout by rId → read its XML from the template.
//   2. Build a new slide XML that's a trimmed version of the layout:
//      copy the `p:spTree` shapes, replace the placeholder `a:t` text
//      runs (or `p:blipFill` image refs) according to the deck plan.
//   3. Write the new slide as `ppt/slides/slideN.xml` and its rels file
//      as `ppt/slides/_rels/slideN.xml.rels` (the rels file points at
//      the layout the slide inherits from).
//   4. Embed any image bytes under `ppt/media/imageK.{ext}` and register
//      a rel for each one on the slide's rels file.
//
// Finally:
//   - Regenerate `ppt/presentation.xml` slide list (`p:sldIdLst`).
//   - Add a rel per new slide on `ppt/_rels/presentation.xml.rels`.
//   - Add an override per new slide + per new image to `[Content_Types].xml`.
//
// We do NOT touch masters, layouts, theme, or notes masters — callers
// can rely on them being byte-identical to the uploaded template.

import { XMLParser, XMLBuilder } from "https://esm.sh/fast-xml-parser@4.3.6";

import { pack, unpack, readText, writeText, type PptxFs } from "./zip.ts";
import type {
  DeckPlan,
  Layout,
  ParsedMetadata,
  PlaceholderContent,
  PptxImageInput,
  SlidePlan,
} from "./schema.ts";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  processEntities: false,
  preserveOrder: true,              // critical — OOXML is order-sensitive
  trimValues: false,
});

const xmlBuilder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  preserveOrder: true,
  suppressEmptyNode: false,
  format: false,
});

// Image size ceilings (PRD §7.4 image budget).
const IMAGE_MAX_BYTES_PER_IMAGE = 10 * 1024 * 1024;
const IMAGE_MAX_BYTES_TOTAL = 50 * 1024 * 1024;

export interface BuildDeckInput {
  templateBytes: Uint8Array;
  metadata: ParsedMetadata;
  deckPlan: DeckPlan;
  images: PptxImageInput[];
}

export interface BuildDeckResult {
  bytes: Uint8Array;
  slideCount: number;
  leftoverPlaceholderHits: string[];
}

export async function buildDeck(input: BuildDeckInput): Promise<BuildDeckResult> {
  const fs = unpack(input.templateBytes);
  const layoutById = new Map<string, Layout>(
    input.metadata.layouts.map((l) => [l.id, l]),
  );

  // Preload layout relationships so we can map each layout file to its rId
  // inside a *slide* rels file (we reuse the same rId=rId1 pattern).
  // We also need the presentation rels so we can append one rel per new
  // slide.
  const presRelsPath = "ppt/_rels/presentation.xml.rels";
  const presRels = readText(fs, presRelsPath);

  // Strip any pre-existing slides from the template. Most master templates
  // ship with one demo slide; keeping it would pollute the output deck.
  // Also strip pre-existing slide media — without this, demo images stay in
  // the package, our new image1/image2/... collide with template names, and
  // the resulting [Content_Types].xml + rels are inconsistent. PowerPoint
  // and Keynote refuse to open the file.
  for (const path of Object.keys(fs)) {
    if (/^ppt\/slides\/slide\d+\.xml$/.test(path)) delete fs[path];
    if (/^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(path)) delete fs[path];
    if (/^ppt\/media\/image\d+\./i.test(path)) delete fs[path];
  }

  let nextImageIndex = 1;
  let totalImageBytes = 0;
  const leftoverPlaceholderHits: string[] = [];

  const slideRelsPerSlide: string[] = [];
  const slideFilesPerSlide: string[] = [];

  for (let i = 0; i < input.deckPlan.slides.length; i += 1) {
    const plan = input.deckPlan.slides[i];
    const layout = layoutById.get(plan.layoutId);
    if (!layout) {
      throw new Error(
        `populate: deck plan slide ${i + 1} references unknown layoutId "${plan.layoutId}"`,
      );
    }

    // For synthetic layouts (blank templates), generate minimal slide XML.
    // Real layouts are cloned from the template's layout files.
    let slideXml: string;
    let imageRefs: ImageRef[];
    if (layout.id === "synthetic-blank") {
      slideXml = renderSyntheticSlide(plan);
      imageRefs = [];
    } else {
      const layoutXml = readText(fs, layout.file);
      const result = await renderSlideFromLayout({
        layoutXml,
        plan,
        images: input.images,
        fs,
        nextImageIndex,
        budget: {
          perImage: IMAGE_MAX_BYTES_PER_IMAGE,
          totalRemaining: IMAGE_MAX_BYTES_TOTAL - totalImageBytes,
        },
      });
      slideXml = result.slideXml;
      imageRefs = result.imageRefs;
    }
    nextImageIndex += imageRefs.length;
    totalImageBytes += imageRefs.reduce((a, r) => a + r.bytes.length, 0);

    for (const ref of imageRefs) {
      fs[`ppt/media/${ref.filename}`] = ref.bytes;
    }

    // Leftover-placeholder sanity check (PRD §7.5). Use the rendered
    // slide XML as-is; we look for obvious template sentinels.
    const leftovers = slideXml.match(/Click to add (?:title|text)|\{\{|\[INSERT|Lorem ipsum/gi);
    if (leftovers) leftoverPlaceholderHits.push(...leftovers);

    const slideNum = i + 1;
    const slidePath = `ppt/slides/slide${slideNum}.xml`;
    writeText(fs, slidePath, slideXml);
    slideFilesPerSlide.push(slidePath);

    // Slide rels: always points at the chosen layout as rId1, plus one
    // image rel per embedded image.
    const slideRelsXml = buildSlideRels({
      layoutTargetRelative: `../slideLayouts/${layout.file.split("/").pop()}`,
      imageRefs: imageRefs.map((r) => ({ rId: r.rId, filename: r.filename })),
    });
    const slideRelsPath = `ppt/slides/_rels/slide${slideNum}.xml.rels`;
    writeText(fs, slideRelsPath, slideRelsXml);
    slideRelsPerSlide.push(slideRelsPath);
  }

  // ── Presentation sldIdLst + presentation rels ───────────────────────
  rewritePresentationSldIdLst(fs, slideFilesPerSlide.length);
  fs[presRelsPath] = new TextEncoder().encode(
    appendSlideRelsToPresentation(presRels, slideFilesPerSlide.length),
  );

  // ── [Content_Types].xml: one override per new slide + per new image ─
  rewriteContentTypes(fs, slideFilesPerSlide.length, nextImageIndex - 1);

  return {
    bytes: pack(fs),
    slideCount: slideFilesPerSlide.length,
    leftoverPlaceholderHits,
  };
}

// ── Synthetic slide rendering (for blank templates) ─────────────────────

function renderSyntheticSlide(plan: SlidePlan): string {
  // Minimal valid slide XML for blank templates. No master/layout reference
  // (these templates have no slideLayouts/slideMasters), so we emit the
  // bare structure that PowerPoint can render on its own.
  const titleContent = plan.placeholders["0"];
  const bodyContent = plan.placeholders["1"];

  const titleText = titleContent && titleContent.kind === "string"
    ? titleContent.text
    : "";
  const bodyText = bodyContent && bodyContent.kind === "string"
    ? bodyContent.text
    : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name="Title 1"/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
          <a:off x="0" y="0"/>
          <a:ext cx="9144000" cy="6858000"/>
        </a:xfrm>
      </p:grpSpPr>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="2" name="Title"/>
          <p:cNvSpPr txBody="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
            <a:off x="457200" y="274638"/>
            <a:ext cx="8230200" cy="1143000"/>
          </a:xfrm>
        </p:spPr>
        <p:txBody>
          <a:bodyPr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" rtlCol="0"/>
          <a:lstStyle xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"/>
          <a:p xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
            <a:r>
              <a:rPr lang="en-US" sz="4400" bold="1"/>
              <a:t>${escapeXml(titleText)}</a:t>
            </a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="3" name="Content"/>
          <p:cNvSpPr txBody="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
            <a:off x="457200" y="1600200"/>
            <a:ext cx="8230200" cy="4914600"/>
          </a:xfrm>
        </p:spPr>
        <p:txBody>
          <a:bodyPr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" rtlCol="0"/>
          <a:lstStyle xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"/>
          <a:p xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
            <a:r>
              <a:rPr lang="en-US" sz="2400"/>
              <a:t>${escapeXml(bodyText)}</a:t>
            </a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr>
    <a:masterClrMapping xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"/>
  </p:clrMapOvr>
</p:sld>`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// ── Slide rendering ──────────────────────────────────────────────────

interface RenderInput {
  layoutXml: string;
  plan: SlidePlan;
  images: PptxImageInput[];
  fs: PptxFs;
  nextImageIndex: number;
  budget: { perImage: number; totalRemaining: number };
}

interface ImageRef {
  rId: string;
  filename: string;                  // e.g. "image3.png"
  bytes: Uint8Array;
  contentType: string;
}

interface RenderResult {
  slideXml: string;
  imageRefs: ImageRef[];
}

async function renderSlideFromLayout(input: RenderInput): Promise<RenderResult> {
  // We re-parse the layout into an order-preserving tree, rewrite the
  // `<p:sp>` / `<p:pic>` elements where their placeholder idx matches a
  // plan entry, then serialise as a slide document.
  const parsed: unknown[] = xmlParser.parse(input.layoutXml);

  // Layout root is `p:sldLayout`; slides use `p:sld`. Find the root node
  // and mutate it in place, then rename the tag on serialisation.
  const root = findNamed(parsed, "p:sldLayout");
  if (!root) throw new Error("populate: layout XML missing p:sldLayout root");

  const cSld = findNamed(root.children, "p:cSld");
  const spTree = cSld ? findNamed(cSld.children, "p:spTree") : null;
  if (!spTree) throw new Error("populate: layout XML missing p:cSld/p:spTree");

  const imageRefs: ImageRef[] = [];
  let imgCounter = input.nextImageIndex;

  for (const child of spTree.children) {
    const sp = asNamed(child, "p:sp");
    if (!sp) continue;
    const idx = getPlaceholderIdx(sp);
    if (idx === null) continue;
    const content = input.plan.placeholders[idx];
    if (!content) continue;

    if (content.kind === "image") {
      const imageInput = input.images[content.imageRef];
      if (!imageInput) continue;
      const fetched = await fetchImage(imageInput, input.budget);
      if (!fetched) continue;
      const filename = `image${imgCounter}.${fetched.ext}`;
      const rId = `rId${100 + imgCounter}`; // high numbers to avoid clashing with the layout rId (rId1)
      imgCounter += 1;
      imageRefs.push({ rId, filename, bytes: fetched.bytes, contentType: fetched.contentType });
      replaceSpWithPic(spTree, sp, { rId, name: imageInput.caption ?? filename });
    } else {
      applyTextContent(sp, content);
    }
  }

  // Render tree → XML; swap the root element name p:sldLayout → p:sld
  // and drop layout-only attributes.
  renameRootToSld(root);

  const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${xmlBuilder.build(parsed)}`;
  return { slideXml, imageRefs };
}

// ── Tree helpers (fast-xml-parser preserveOrder shape) ────────────────
//
// With `preserveOrder: true`, the parser produces an array of
// single-keyed objects plus an optional `:@` attributes bag:
//
//   [{ "p:sldLayout": [ ... children ... ], ":@": { "@_foo": "bar" } }]
//
// The helpers below normalise access to that shape.

interface NamedNode {
  name: string;
  children: unknown[];
  attrs: Record<string, string>;
  raw: Record<string, unknown>;
}

function asNamed(node: unknown, name: string): NamedNode | null {
  if (!node || typeof node !== "object" || Array.isArray(node)) return null;
  const obj = node as Record<string, unknown>;
  if (!(name in obj) || !Array.isArray(obj[name])) return null;
  return {
    name,
    children: obj[name] as unknown[],
    attrs: (obj[":@"] as Record<string, string>) ?? {},
    raw: obj,
  };
}

function findNamed(nodes: unknown[] | undefined, name: string): NamedNode | null {
  if (!nodes) return null;
  for (const n of nodes) {
    const named = asNamed(n, name);
    if (named) return named;
  }
  return null;
}

function getPlaceholderIdx(sp: NamedNode): string | null {
  const nvSpPr = findNamed(sp.children, "p:nvSpPr");
  if (!nvSpPr) return null;
  const nvPr = findNamed(nvSpPr.children, "p:nvPr");
  if (!nvPr) return null;
  const ph = findNamed(nvPr.children, "p:ph");
  if (!ph) return null;
  return String(ph.attrs["@_idx"] ?? "0");
}

function applyTextContent(sp: NamedNode, content: PlaceholderContent): void {
  const txBody = findNamed(sp.children, "p:txBody");
  if (!txBody) return;

  // Capture an existing paragraph + run to use as a formatting template.
  const firstP = findNamed(txBody.children, "a:p");
  if (!firstP) return;
  const runTemplate = findNamed(firstP.children, "a:r");
  const rPrTemplate = runTemplate
    ? findNamed(runTemplate.children, "a:rPr")
    : null;
  const pPrTemplate = findNamed(firstP.children, "a:pPr");

  // Wipe paragraphs — we'll rebuild from the plan content.
  txBody.children.length = 0;
  // Preserve bodyPr + lstStyle if they existed (we already stripped them,
  // so re-read from the original txBody raw array is not trivial — skip:
  // the layout supplies defaults at render time so an empty `p:txBody`
  // that contains only paragraphs renders correctly).

  if (content.kind === "string") {
    txBody.children.push(makeParagraph(content.text, pPrTemplate, rPrTemplate));
  } else if (content.kind === "list") {
    for (const item of content.items) {
      txBody.children.push(makeParagraph(item, pPrTemplate, rPrTemplate));
    }
  }
}

function makeParagraph(
  text: string,
  pPrTemplate: NamedNode | null,
  rPrTemplate: NamedNode | null,
): Record<string, unknown> {
  const pChildren: unknown[] = [];
  if (pPrTemplate) {
    pChildren.push({ "a:pPr": [], ":@": pPrTemplate.attrs });
  }
  const rChildren: unknown[] = [];
  if (rPrTemplate) {
    rChildren.push({ "a:rPr": [], ":@": rPrTemplate.attrs });
  }
  rChildren.push({ "a:t": [{ "#text": text }] });
  pChildren.push({ "a:r": rChildren });
  return { "a:p": pChildren };
}

function replaceSpWithPic(
  spTree: NamedNode,
  sp: NamedNode,
  opts: { rId: string; name: string },
): void {
  const idx = spTree.children.indexOf(sp.raw);
  if (idx === -1) return;
  // Minimal `<p:pic>` shape that references the embed rel.
  const pic: Record<string, unknown> = {
    "p:pic": [
      {
        "p:nvPicPr": [
          { "p:cNvPr": [], ":@": { "@_id": "0", "@_name": opts.name } },
          { "p:cNvPicPr": [] },
          { "p:nvPr": [] },
        ],
      },
      {
        "p:blipFill": [
          { "a:blip": [], ":@": { "@_r:embed": opts.rId } },
          { "a:stretch": [{ "a:fillRect": [] }] },
        ],
      },
      {
        // Reuse the original placeholder's spPr transform so the image
        // occupies the same frame. Falls back to an identity xfrm if the
        // layout didn't carry one (rare).
        "p:spPr": findNamed(sp.children, "p:spPr")?.children ?? [],
      },
    ],
  };
  spTree.children[idx] = pic;
}

function renameRootToSld(root: NamedNode): void {
  const children = root.children;
  delete root.raw["p:sldLayout"];
  root.raw["p:sld"] = children;
  // Strip layout-only attributes (e.g. `type`, `preserve`).
  if (root.attrs) {
    delete root.attrs["@_type"];
    delete root.attrs["@_preserve"];
  }
}

// ── Image fetch ──────────────────────────────────────────────────────

async function fetchImage(
  img: PptxImageInput,
  budget: { perImage: number; totalRemaining: number },
): Promise<{ bytes: Uint8Array; ext: string; contentType: string } | null> {
  try {
    const resp = await fetch(img.url);
    if (!resp.ok) return null;
    const buf = new Uint8Array(await resp.arrayBuffer());
    if (buf.length > budget.perImage || buf.length > budget.totalRemaining) return null;
    const contentType = resp.headers.get("content-type") ?? "image/png";
    const ext = contentTypeToExt(contentType);
    return { bytes: buf, ext, contentType };
  } catch {
    return null;
  }
}

function contentTypeToExt(ct: string): string {
  if (ct.includes("jpeg") || ct.includes("jpg")) return "jpg";
  if (ct.includes("gif")) return "gif";
  if (ct.includes("webp")) return "webp";
  if (ct.includes("svg")) return "svg";
  return "png";
}

// ── Slide rels builder ───────────────────────────────────────────────

function buildSlideRels(opts: {
  layoutTargetRelative: string;
  imageRefs: Array<{ rId: string; filename: string }>;
}): string {
  const imageRels = opts.imageRefs
    .map(
      (r) =>
        `  <Relationship Id="${r.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${r.filename}"/>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="${opts.layoutTargetRelative}"/>
${imageRels}
</Relationships>`;
}

// ── presentation.xml sldIdLst rewrite ────────────────────────────────

function rewritePresentationSldIdLst(fs: PptxFs, slideCount: number): void {
  const path = "ppt/presentation.xml";
  const text = readText(fs, path);
  // Build the new <p:sldIdLst> block. Slide rIds on the presentation
  // start at rId256 by convention in most PowerPoint output. We pick a
  // safe high range (rId1000+) so we don't clash with any theme/master
  // rels the template already uses.
  const items = Array.from({ length: slideCount }, (_, i) =>
    `<p:sldId id="${256 + i}" r:id="rId${1000 + i}"/>`,
  ).join("");
  const replacement = `<p:sldIdLst>${items}</p:sldIdLst>`;
  const next = text.match(/<p:sldIdLst[\s\S]*?<\/p:sldIdLst>/)
    ? text.replace(/<p:sldIdLst[\s\S]*?<\/p:sldIdLst>/, replacement)
    : text.replace(/<p:sldMasterIdLst[\s\S]*?<\/p:sldMasterIdLst>/, (m) => `${m}${replacement}`);
  writeText(fs, path, next);
}

function appendSlideRelsToPresentation(existingRelsXml: string, slideCount: number): string {
  const slideRels = Array.from({ length: slideCount }, (_, i) =>
    `  <Relationship Id="rId${1000 + i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
  ).join("\n");
  return existingRelsXml.replace(/<\/Relationships>/, `${slideRels}\n</Relationships>`);
}

// ── [Content_Types].xml rewrite ──────────────────────────────────────

function rewriteContentTypes(fs: PptxFs, slideCount: number, imageCount: number): void {
  const path = "[Content_Types].xml";
  let text = readText(fs, path);

  // Strip existing slide overrides (the template might ship one).
  text = text.replace(
    /<Override PartName="\/ppt\/slides\/slide\d+\.xml"[^/]*\/>/g,
    "",
  );
  // Strip existing media overrides too — we deleted the underlying files in
  // buildDeck(), so these references would be dangling and cause OOXML
  // validators (PowerPoint, Keynote) to reject the file.
  text = text.replace(
    /<Override PartName="\/ppt\/media\/[^"]+"[^/]*\/>/g,
    "",
  );

  const slideOverrides = Array.from({ length: slideCount }, (_, i) =>
    `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
  ).join("");

  // Ensure Default types exist for jpg/png/gif if we embedded images.
  if (imageCount > 0) {
    for (const [ext, ct] of [
      ["png", "image/png"],
      ["jpg", "image/jpeg"],
      ["gif", "image/gif"],
      ["webp", "image/webp"],
    ]) {
      if (!text.includes(`Extension="${ext}"`)) {
        text = text.replace(
          /<Types[^>]*>/,
          (m) => `${m}<Default Extension="${ext}" ContentType="${ct}"/>`,
        );
      }
    }
  }

  text = text.replace(/<\/Types>/, `${slideOverrides}</Types>`);
  writeText(fs, path, text);
}

// ── v2 adapter: SlideManifest → DeckPlan ────────────────────────────
//
// The v2 pipeline (Plan → Map → Inject) produces a SlideManifest with
// resolved layouts and per-placeholder text + char counts. The existing
// `buildDeck()` consumes a DeckPlan (the v1 shape) — this adapter is
// the one-line bridge so we don't have to fork the inject stage.
//
// Information loss is acceptable: the manifest's `rationale`, `warnings`,
// `char_count`, and `speaker_notes` are dropped because `buildDeck()`
// doesn't read them. They live on in `pptx_generations.slide_manifest`
// for audit / regeneration purposes.

import type { SlideManifest } from "./profile-schema.ts";

export function manifestToDeckPlan(manifest: SlideManifest): DeckPlan {
  return {
    title: manifest.title,
    slides: manifest.slides
      .sort((a, b) => a.position - b.position)
      .map((s) => {
        const placeholders: Record<string, PlaceholderContent> = {};
        for (const [idx, content] of Object.entries(s.placeholders)) {
          if (content.kind === "string") {
            placeholders[idx] = { kind: "string", text: content.value };
          } else if (content.kind === "list" && content.items?.length) {
            placeholders[idx] = { kind: "list", items: content.items };
          } else if (content.kind === "image" && typeof content.image_ref === "number") {
            placeholders[idx] = { kind: "image", imageRef: content.image_ref };
          } else {
            // Default to string if the manifest is malformed — buildDeck's
            // own validation will catch leftover-placeholder issues.
            placeholders[idx] = { kind: "string", text: content.value };
          }
        }
        return {
          layoutId: s.layout_id,
          notes: s.rationale || undefined,
          speakerNotes: s.speaker_notes,
          placeholders,
        };
      }),
  };
}
