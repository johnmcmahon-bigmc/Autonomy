import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

// Parse the DS icon barrel at lint time so the list of "already replaced"
// icons stays in lockstep with whatever `scripts/generate-ds-icons.mjs`
// emitted. Do NOT hand-edit — add new icons to the source at
// `/Users/theprestigeceo/Desktop/Icon replacements.txt`, re-run the
// generator, and this list updates automatically on the next lint.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DS_ICON_NAMES = (() => {
  const barrel = path.join(__dirname, "src", "components", "icons", "ds", "index.ts");
  if (!fs.existsSync(barrel)) return [];
  const text = fs.readFileSync(barrel, "utf8");
  const names = [];
  const re = /export\s*\{\s*([A-Za-z0-9_]+)\s*\}\s*from/g;
  let m;
  while ((m = re.exec(text)) !== null) names.push(m[1]);
  return names;
})();

export default tseslint.config(
  { ignores: ["dist"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  // ── Design System Phase A — additive guardrails ───────────────────
  // Flag classname drift against DESIGN_SYSTEM.md so new code lands on
  // the canonical tokens. Rules are `warn` level so CI stays green while
  // Phase C page-by-page cleanup lands; flip to `error` after Phase C
  // completes.
  //
  // Exclusions:
  //  - `src/components/ui/**` — primitives own their own class strings
  //    and drive Phase B changes; linting them here creates noise.
  //  - `src/pages/DesignSystem.tsx` — reference page keeps literal hex
  //    codes and off-ladder radii on purpose so designers can compare.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/components/ui/**",
      "src/pages/DesignSystem.tsx",
    ],
    rules: {
      // esquery's `Literal[value=/.../]` uses JS regex, but a literal
      // forward slash in the pattern breaks its lexer — so these regexes
      // rely on `\\b` word boundaries instead of explicit `(^|\\s|/)`
      // anchors. That also matches `hover:text-white`, `md:rounded-lg`,
      // and the `text-white/40` opacity form, which is what we want.
      // Phase C complete: every src/ file (outside the explicit exemptions
      // above) is now DS-conformant, so these rules flip from `warn` to
      // `error`. New drift fails CI instead of silently accumulating.
      "no-restricted-syntax": [
        "error",
        {
          // `text-white` — use `text-[#F8F8FF]` (Violete White) or the
          // `corp-violet-white` token instead. The spec is explicit:
          // never pure white; always off-white for readability.
          selector: "Literal[value=/\\btext-white\\b/]",
          message:
            "DS §2 — avoid `text-white`; use `text-[#F8F8FF]` or `text-corp-violet-white`.",
        },
        {
          // Off-ladder radii — prefer `rounded-ds-{4,8,10,12,16,20,24,40}`
          // or `rounded-full` / `rounded-none`.
          selector:
            "Literal[value=/\\brounded-(sm|lg|xl|2xl|3xl)\\b/]",
          message:
            "DS §3 — off-ladder radius. Use `rounded-ds-{4,8,10,12,16,20,24,40}` or `rounded-full` / `rounded-none`.",
        },
        {
          // Off-spec shadows — use `shadow-card` / `shadow-card-lg`.
          selector:
            "Literal[value=/\\bshadow-(md|lg|xl|2xl|inner)\\b/]",
          message:
            "DS §3 — off-spec shadow. Use `shadow-card` or `shadow-card-lg` (both wired to the `--card-shadow` tokens).",
        },
        {
          // DS §2 — the palette is finite and the Tailwind default
          // colour scales (slate/gray/zinc/neutral/stone/red/rose/pink/
          // emerald/green/teal/lime/blue/indigo/sky/cyan/amber/orange/
          // yellow/purple/violet/fuchsia × 50-950) bypass it. Every
          // allowed colour lives under the arbitrary-value form
          // (`bg-[#594CE8]`, `text-[#676597]`, …) — the palette-
          // migration sweep in `chore/palette-migration-sweep` collapsed
          // ~1,100 drift occurrences onto the canonical set. This rule
          // stops new drift landing.
          //
          // If a genuinely new colour is needed, add it to the palette
          // in DESIGN_SYSTEM.md §2 first, then reference it as an
          // arbitrary value.
          // esquery's regex lexer can't handle literal `/` in the
          // pattern (see the note on text-white above). Matching the
          // base `{prefix}-{family}-{scale}` is enough — the \b at the
          // end asserts on the boundary between the digit and any
          // opacity modifier like `/30`, so `bg-red-500/30` still hits.
          selector:
            "Literal[value=/\\b(text|bg|border(?:-[lrtbxyse])?|ring(?:-offset)?|divide(?:-[xy])?|fill|stroke|from|to|via|placeholder|decoration|accent|outline|caret|shadow)-(slate|gray|zinc|neutral|stone|red|rose|pink|emerald|green|teal|lime|blue|indigo|sky|cyan|amber|orange|yellow|purple|violet|fuchsia)-(50|100|200|300|400|500|600|700|800|900|950)\\b/]",
          message:
            "DS §2 — Tailwind default colour scales bypass the palette. Use the arbitrary-value form referencing a canonical hex (e.g. `text-[#676597]`, `bg-[#F5F3FF]`). See DESIGN_SYSTEM.md §2 for the full list.",
        },
      ],
    },
  },
  // ── Design System §23a — Icons ─────────────────────────────────────
  // Every icon in this list has an authoritative brand mark under
  // `src/components/icons/ds/`. Importing the same name from
  // `lucide-react` would silently re-introduce the generic glyph on top
  // of the branded one, so the rule below forbids those specific named
  // imports from `lucide-react`.
  //
  // Icons NOT on this list are still allowed from `lucide-react` — the
  // DS set is a living list. To expand it: add the SVG to the source at
  // `/Users/theprestigeceo/Desktop/Icon replacements.txt`, re-run
  // `node scripts/generate-ds-icons.mjs`, and this rule picks up the
  // new name automatically.
  //
  // The exclusion set matches the other DS rules — primitives own their
  // icon choices (some render literal Lucide glyphs for semantic reasons),
  // and the DS reference page intentionally imports icons from the same
  // source a designer would read the spec against.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/components/ui/**",
      "src/pages/DesignSystem.tsx",
      "src/components/icons/ds/**",
      "scripts/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "lucide-react",
              importNames: DS_ICON_NAMES,
              message:
                "DS §23a — this icon exists in `@/components/icons/ds`. Import from there instead of `lucide-react` so the branded glyph ships.",
            },
          ],
        },
      ],
    },
  },
);
