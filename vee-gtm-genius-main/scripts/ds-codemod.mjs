#!/usr/bin/env node
/**
 * Design System Phase C — mechanical codemod.
 *
 * Rewrites the known-safe DS violations surfaced by the Phase A ESLint
 * rules. Targets every `src/**\/*.{ts,tsx}` file except the ones the DS
 * lint rules already exempt (`src/components/ui/**` primitives own their
 * class strings; `src/pages/DesignSystem.tsx` keeps literal hex codes on
 * purpose so designers can compare against the spec).
 *
 * Swaps:
 *   - rounded-sm   → rounded-ds-4
 *   - rounded-lg   → rounded-ds-8   (Tailwind default `lg` is 8 px)
 *   - rounded-xl   → rounded-ds-12
 *   - rounded-2xl  → rounded-ds-16
 *   - rounded-3xl  → rounded-ds-24
 *   - shadow-md    → shadow-card
 *   - shadow-lg    → shadow-card
 *   - shadow-xl    → shadow-card-lg
 *   - shadow-2xl   → shadow-card-lg
 *   - text-white   → text-corp-violet-white (#F8F8FF)
 *
 * `shadow-inner` is left alone (inset shadows have no ds-ladder mapping).
 * Directional radii like `rounded-t-lg` / `rounded-tl-xl` are left alone —
 * the ladder doesn't define per-side aliases, and those classes aren't
 * flagged by the Phase A ESLint rules either.
 *
 * Every replacement preserves Tailwind modifier prefixes (`hover:`,
 * `md:`, `dark:`, `group-hover:`, etc.) because the match uses a word
 * boundary before the class root.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(ROOT, "src");

const EXEMPT_PREFIXES = [
  path.join(SRC, "components", "ui") + path.sep,
];
const EXEMPT_FILES = new Set([
  path.join(SRC, "pages", "DesignSystem.tsx"),
]);

// Each replacement is a pair of [regex, replacement]. The regex uses `\b`
// at both ends to match Tailwind classes inside strings while allowing
// `hover:` / `md:` / `dark:` modifiers before the class root.
const SWAPS = [
  [/\brounded-sm\b/g, "rounded-ds-4"],
  [/\brounded-lg\b/g, "rounded-ds-8"],
  [/\brounded-xl\b/g, "rounded-ds-12"],
  [/\brounded-2xl\b/g, "rounded-ds-16"],
  [/\brounded-3xl\b/g, "rounded-ds-24"],
  [/\bshadow-md\b/g, "shadow-card"],
  [/\bshadow-lg\b/g, "shadow-card"],
  [/\bshadow-xl\b/g, "shadow-card-lg"],
  [/\bshadow-2xl\b/g, "shadow-card-lg"],
  [/\btext-white\b/g, "text-corp-violet-white"],
];

/** @returns {string[]} all .ts/.tsx files under src, excluding exempt. */
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function isExempt(file) {
  if (EXEMPT_FILES.has(file)) return true;
  return EXEMPT_PREFIXES.some((prefix) => file.startsWith(prefix));
}

function rewrite(file) {
  const before = fs.readFileSync(file, "utf8");
  let after = before;
  for (const [pattern, replacement] of SWAPS) {
    after = after.replace(pattern, replacement);
  }
  if (after !== before) {
    fs.writeFileSync(file, after, "utf8");
    return true;
  }
  return false;
}

const files = walk(SRC).filter((f) => !isExempt(f));
let touched = 0;
for (const file of files) {
  if (rewrite(file)) touched += 1;
}
console.log(`ds-codemod: rewrote ${touched} of ${files.length} files`);
