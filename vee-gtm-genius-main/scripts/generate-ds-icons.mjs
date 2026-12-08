#!/usr/bin/env node
/**
 * Design System — icon generator.
 *
 * Parses `/Users/theprestigeceo/Desktop/Icon replacements.txt` (a tab-
 * separated `Name<TAB>"<svg>…</svg>"` dump from the brand icon set) and
 * emits one React component per icon under `src/components/icons/ds/`,
 * plus a barrel `index.ts`.
 *
 * Each generated component:
 *   - wraps the raw SVG verbatim so the designer's colour choices land
 *     pixel-for-pixel in-app (these are opinionated brand marks, not
 *     tintable glyphs — see DESIGN_SYSTEM.md §23a)
 *   - forwards `className` and every other `SVGProps` to the <svg> root
 *     so consumers can still size via Tailwind (`className="h-4 w-4"`)
 *   - drops the raw width/height attributes from the SVG and moves them
 *     to defaults, so `className="h-4 w-4"` wins without needing
 *     `!important`
 *
 * Re-run this whenever the replacements file is updated:
 *   node scripts/generate-ds-icons.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SOURCE = "/Users/theprestigeceo/Desktop/Icon replacements.txt";
const OUT_DIR = path.join(ROOT, "src", "components", "icons", "ds");

function parse(text) {
  // Records come in two shapes in the source dump:
  //   (A)  Name<TAB>"<svg …>…</svg>\n"     — multi-line, quote-wrapped
  //   (B)  Name<TAB><?xml …?><svg …/></svg>  — single-line, no quotes
  // We handle both: find every line that starts a record, then greedily
  // consume everything up to either the closing `"` (shape A) or the
  // closing `</svg>` on the same line (shape B).
  const records = [];
  const lines = text.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const header = /^([A-Z][A-Za-z0-9]*)\t(.*)$/.exec(lines[i]);
    if (!header) {
      i += 1;
      continue;
    }
    const [, name, rest] = header;
    if (rest.startsWith('"')) {
      // Shape A — quote-wrapped, may span multiple lines until a line
      // that ends with `"` (optionally after trailing whitespace).
      let body = rest.slice(1);
      if (body.trimEnd().endsWith('"')) {
        body = body.trimEnd().slice(0, -1);
        records.push({ name, svg: body.trim() });
        i += 1;
        continue;
      }
      i += 1;
      while (i < lines.length) {
        const line = lines[i];
        if (line.trimEnd().endsWith('"')) {
          body += "\n" + line.trimEnd().slice(0, -1);
          i += 1;
          break;
        }
        body += "\n" + line;
        i += 1;
      }
      records.push({ name, svg: body.trim() });
    } else {
      // Shape B — everything after the tab is the SVG (possibly preceded
      // by an <?xml ?> prolog, which we strip since React doesn't need it).
      const svg = rest.replace(/^<\?xml[^?]*\?>/, "").trim();
      records.push({ name, svg });
      i += 1;
    }
  }
  return records;
}

function rewriteSvgForReact(svg) {
  // We strip width/height from the <svg> root so React's sizing via
  // className (`h-4 w-4`) wins over the baked-in attributes. viewBox is
  // preserved so the proportions stay correct.
  let out = svg.replace(/<svg\b([^>]*)>/, (_m, attrs) => {
    const cleaned = attrs
      .replace(/\swidth="[^"]*"/g, "")
      .replace(/\sheight="[^"]*"/g, "");
    // Merge author attrs with `{...props}` so callers can override any of
    // them. `ref` is forwarded explicitly. `className` comes via props.
    return `<svg${cleaned} ref={ref} {...props}>`;
  });

  // DS §4 — Accent Contrast Rule. The brand source dump bakes
  // `fill="#000000"` / `stroke="#000000"` / `color="#000000"` into
  // every glyph because the artist worked on a white canvas. Left
  // alone, these icons render BLACK on a purple Run/Save button (see
  // QA round 2). Rewriting them to `currentColor` lets each icon
  // inherit its parent button's text colour — so the global CSS rule
  // (`button.bg-primary svg { color: white }`) actually lands. This
  // also makes ghost / outline buttons tint correctly without per-
  // icon overrides.
  //
  // Scoped to literal black only — coloured fills (the brand health
  // gradients and accent purple in pictographic icons) are
  // intentional and stay put.
  out = out
    .replace(/\sfill="#000000"/g, ' fill="currentColor"')
    .replace(/\sstroke="#000000"/g, ' stroke="currentColor"')
    .replace(/\scolor="#000000"/g, ' color="currentColor"');

  // Ensure we pass the original width/height as defaults by pulling them
  // from the original SVG. We do this by extracting them first.
  const wm = /<svg\b[^>]*\swidth="([^"]*)"/.exec(svg);
  const hm = /<svg\b[^>]*\sheight="([^"]*)"/.exec(svg);
  const width = wm ? wm[1] : "24";
  const height = hm ? hm[1] : "24";

  return { jsx: out, width, height };
}

function toPascal(name) {
  return name.replace(/(^|[^A-Za-z0-9])([a-z])/g, (_m, sep, ch) => sep + ch.toUpperCase());
}

function toKebab(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

function svgToJsx(svg) {
  // Convert HTML-ish attrs to JSX camelCase. The replacement file already
  // uses valid SVG markup, so we only need the handful of attrs React
  // cares about (xmlns:xlink, clip-path, fill-rule, clip-rule, stroke-*,
  // stroke-linecap, stroke-linejoin, stop-color, stop-opacity,
  // xmlns:xlink → xmlnsXlink, xlink:href → xlinkHref).
  const attrMap = [
    ["fill-rule", "fillRule"],
    ["clip-rule", "clipRule"],
    ["clip-path", "clipPath"],
    ["stroke-width", "strokeWidth"],
    ["stroke-linecap", "strokeLinecap"],
    ["stroke-linejoin", "strokeLinejoin"],
    ["stroke-miterlimit", "strokeMiterlimit"],
    ["stroke-dasharray", "strokeDasharray"],
    ["stroke-dashoffset", "strokeDashoffset"],
    ["stroke-opacity", "strokeOpacity"],
    ["fill-opacity", "fillOpacity"],
    ["stop-color", "stopColor"],
    ["stop-opacity", "stopOpacity"],
    ["xmlns:xlink", "xmlnsXlink"],
    ["xlink:href", "xlinkHref"],
    ["patternContentUnits", "patternContentUnits"], // already camel
  ];
  let out = svg;
  for (const [from, to] of attrMap) {
    // Replace as whole-attribute name only (preceded by whitespace).
    out = out.replace(new RegExp(`\\s${from}=`, "g"), ` ${to}=`);
  }
  return out;
}

function generateComponent({ name, svg }) {
  const { jsx: injected, width, height } = rewriteSvgForReact(svg);
  const body = svgToJsx(injected);
  return `// Auto-generated by scripts/generate-ds-icons.mjs — do not edit by hand.
// Re-run the script after updating the icon replacements source.
import * as React from "react";

export interface ${name}IconProps extends React.SVGProps<SVGSVGElement> {}

export const ${name} = React.forwardRef<SVGSVGElement, ${name}IconProps>(
  ({ width = ${JSON.stringify(width)}, height = ${JSON.stringify(height)}, ...props }, ref) => (
    ${body.replace("{...props}", "width={width} height={height} {...props}")}
  )
);
${name}.displayName = "${name}";
`;
}

function main() {
  const text = fs.readFileSync(SOURCE, "utf8");
  const records = parse(text);

  // Preserve any files marked `// HAND-EDITED` at the top — these are
  // icons whose source SVG in `Icon replacements.txt` was broken
  // (typically a raster PNG inside an SVG that ignored `currentColor`)
  // and have been replaced with a clean stroke vector. Rewriting them
  // would silently re-break the UI.
  const handEdited = new Map();
  if (fs.existsSync(OUT_DIR)) {
    for (const f of fs.readdirSync(OUT_DIR)) {
      if (!f.endsWith(".tsx")) continue;
      const full = path.join(OUT_DIR, f);
      const head = fs.readFileSync(full, "utf8").slice(0, 200);
      if (/^\/\/\s*HAND-EDITED/.test(head)) {
        handEdited.set(f, fs.readFileSync(full, "utf8"));
      }
    }
  }

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Restore hand-edited files first so the generator can't accidentally
  // overwrite them if the source dump happens to include the same name.
  for (const [filename, contents] of handEdited.entries()) {
    fs.writeFileSync(path.join(OUT_DIR, filename), contents, "utf8");
  }

  const barrel = [];
  for (const record of records) {
    const filename = `${record.name}.tsx`;
    if (handEdited.has(filename)) {
      // Skip writing — the hand-edited file is already in place. Still
      // include the export in the barrel so consumers keep working.
      barrel.push(`export { ${record.name} } from "./${record.name}";`);
      continue;
    }
    const code = generateComponent(record);
    fs.writeFileSync(path.join(OUT_DIR, filename), code, "utf8");
    barrel.push(`export { ${record.name} } from "./${record.name}";`);
  }
  // Make sure hand-edited icons that aren't in the source dump still
  // get an export entry.
  for (const filename of handEdited.keys()) {
    const name = filename.replace(/\.tsx$/, "");
    if (!barrel.some((l) => l.includes(`./${name}";`))) {
      barrel.push(`export { ${name} } from "./${name}";`);
    }
  }
  // Header comment on the barrel.
  const header = `// Auto-generated by scripts/generate-ds-icons.mjs — do not edit by hand.
//
// These are the canonical brand icons from the Vee Design System. They
// carry baked-in colours (accent #594CE8, violete-gray #918EB1, health
// greens and reds) so the glyph + colour read as one design decision.
//
// Rule: do NOT import new icons from \`lucide-react\`. If you need a glyph
// that isn't here, add it to the source at \`/Users/theprestigeceo/Desktop/
// Icon replacements.txt\` and re-run \`node scripts/generate-ds-icons.mjs\`.
// The ESLint rule in \`eslint.config.js\` enforces this.

`;
  fs.writeFileSync(path.join(OUT_DIR, "index.ts"), header + barrel.join("\n") + "\n");
  console.log(`Generated ${records.length} DS icon components in ${OUT_DIR}`);
}

main();
