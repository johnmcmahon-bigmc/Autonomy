// Thin wrappers around fflate for the PPTX pipeline.
//
// `.pptx` files are a flat ZIP of XML + media, so the entire pipeline
// treats a template as a dictionary `{ [path: string]: Uint8Array }`.
// These helpers exist so `parse.ts` and `populate.ts` don't have to know
// that fflate's `unzipSync` / `zipSync` are the actual drivers — it also
// means we can swap the implementation later (e.g. streaming) without
// touching the callers.
//
// fflate's sync API is fine for sub-50 MB templates in Edge Function
// memory. The PRD caps uploads at 50 MB and outputs at ~100 MB, both
// well inside Deno's default 128 MB heap.

import { unzipSync, zipSync, strToU8, strFromU8 } from "https://esm.sh/fflate@0.8.2";

export type PptxFs = Record<string, Uint8Array>;

/** Unzip a .pptx into an in-memory filesystem dict keyed by archive path. */
export function unpack(bytes: Uint8Array): PptxFs {
  // fflate returns a plain object; copy keys so callers can freely mutate.
  const out = unzipSync(bytes);
  return { ...out };
}

/**
 * Zip an in-memory filesystem dict back into .pptx bytes.
 *
 * We use DEFLATE level 6 (default) — matches PowerPoint's own output and
 * keeps us well under the 100 MB output bucket ceiling even for
 * image-heavy decks.
 */
export function pack(fs: PptxFs): Uint8Array {
  return zipSync(fs, { level: 6 });
}

export function readText(fs: PptxFs, path: string): string {
  const entry = fs[path];
  if (!entry) throw new Error(`pptx: missing archive entry "${path}"`);
  return strFromU8(entry);
}

export function writeText(fs: PptxFs, path: string, text: string): void {
  fs[path] = strToU8(text);
}

/**
 * Sanity-check an output `PptxFs` before we ship it. Cheapest validation
 * we can run without actually opening the file in PowerPoint — every real
 * .pptx has these three paths.
 */
export function assertPptxShape(fs: PptxFs): void {
  for (const required of ["[Content_Types].xml", "ppt/presentation.xml", "_rels/.rels"]) {
    if (!fs[required]) {
      throw new Error(`pptx: output is missing "${required}"`);
    }
  }
  const slideCount = Object.keys(fs).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p)).length;
  if (slideCount < 1) {
    throw new Error("pptx: output contains no slides");
  }
}
