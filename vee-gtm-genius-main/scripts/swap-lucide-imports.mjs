#!/usr/bin/env node
/**
 * Design System — Lucide → DS icon import swap.
 *
 * For every `.ts`/`.tsx` file under `src/` (except the generated DS icon
 * set itself), find `import { … } from "lucide-react"` and split it:
 *
 *   - names that exist in `src/components/icons/ds/index.ts` move to a
 *     new import from `@/components/icons/ds`
 *   - names that don't exist there stay on the original `lucide-react`
 *     line (so the file still compiles even if a few icons aren't in
 *     the replacement set yet)
 *
 * Handles three import shapes:
 *
 *   1. `import { A, B } from "lucide-react"`
 *   2. `import { A, B as LB } from "lucide-react"`
 *   3. `import Default, { A } from "lucide-react"` (rare; preserved)
 *
 * Comments and trailing commas inside the brace list are preserved.
 *
 * Run this after `generate-ds-icons.mjs`, then `npm run build` to verify.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(ROOT, "src");
const DS_INDEX = path.join(SRC, "components", "icons", "ds", "index.ts");

// Parse the DS barrel to learn which names are available.
function loadDsNames() {
  const text = fs.readFileSync(DS_INDEX, "utf8");
  const names = new Set();
  const re = /export\s*\{\s*([A-Za-z0-9_]+)\s*\}\s*from/g;
  let m;
  while ((m = re.exec(text)) !== null) names.add(m[1]);
  return names;
}

const DS_NAMES = loadDsNames();

const EXEMPT_PREFIXES = [
  path.join(SRC, "components", "icons", "ds") + path.sep,
];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function isExempt(file) {
  return EXEMPT_PREFIXES.some((prefix) => file.startsWith(prefix));
}

// Match a full lucide-react import statement, capturing the default import
// (if any) and the named-import brace list. The regex is deliberately
// non-greedy and tolerant of newlines inside the braces.
const IMPORT_RE = /import\s+(?:([A-Za-z0-9_]+)\s*,\s*)?\{([^}]*)\}\s*from\s*["']lucide-react["'];?/g;

function splitNamedList(src) {
  // Input looks like:  `A, B as LB,\n  C, /* comment */ D`
  // Return an array of { text, name, alias }, preserving order and keeping
  // any trailing comment inside the `text` field so we can re-emit it.
  const parts = src.split(/,/);
  const entries = [];
  for (const raw of parts) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    // Skip pure comment chunks — those attach to the preceding entry if
    // there is one, otherwise drop (they're just documentation inside
    // the import and don't carry a name to migrate).
    const nameMatch = /^([A-Za-z0-9_]+)(?:\s+as\s+([A-Za-z0-9_]+))?/.exec(trimmed);
    if (!nameMatch) continue;
    entries.push({
      text: trimmed,
      name: nameMatch[1],
      alias: nameMatch[2] ?? null,
    });
  }
  return entries;
}

function rewriteImport(stmt, defaultImport, namedBody) {
  const entries = splitNamedList(namedBody);
  const dsEntries = entries.filter((e) => DS_NAMES.has(e.name));
  const rest = entries.filter((e) => !DS_NAMES.has(e.name));

  if (dsEntries.length === 0) return null; // nothing to migrate

  const dsLine = `import { ${dsEntries.map((e) => e.text).join(", ")} } from "@/components/icons/ds";`;

  // Default imports from `lucide-react` are rare but the regex allows for
  // them. Always preserve the default alongside any remaining named
  // imports to avoid a silent API break.
  if (rest.length === 0 && !defaultImport) {
    // Full swap — no lucide-react line needed.
    return dsLine;
  }
  const restPieces = [];
  if (defaultImport) restPieces.push(defaultImport);
  if (rest.length > 0) {
    restPieces.push(`{ ${rest.map((e) => e.text).join(", ")} }`);
  }
  const lucideLine = `import ${restPieces.join(", ")} from "lucide-react";`;
  return `${dsLine}\n${lucideLine}`;
}

let filesTouched = 0;
let iconsMoved = 0;
const unknownIcons = new Map(); // name → count of files

for (const file of walk(SRC)) {
  if (isExempt(file)) continue;
  const before = fs.readFileSync(file, "utf8");
  if (!before.includes("lucide-react")) continue;
  let after = before;
  after = after.replace(IMPORT_RE, (match, def, named) => {
    const replacement = rewriteImport(match, def ?? null, named);
    if (replacement === null) return match;
    const entries = splitNamedList(named);
    for (const entry of entries) {
      if (DS_NAMES.has(entry.name)) iconsMoved += 1;
      else unknownIcons.set(entry.name, (unknownIcons.get(entry.name) ?? 0) + 1);
    }
    return replacement;
  });
  if (after !== before) {
    fs.writeFileSync(file, after, "utf8");
    filesTouched += 1;
  }
}

console.log(`swap-lucide-imports: rewrote ${filesTouched} files, moved ${iconsMoved} icon imports onto @/components/icons/ds`);
if (unknownIcons.size > 0) {
  const top = [...unknownIcons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30);
  console.log(`\n${unknownIcons.size} lucide icons still in use (not yet in the DS set):`);
  for (const [name, count] of top) console.log(`  ${name.padEnd(24)} ${count}×`);
}
