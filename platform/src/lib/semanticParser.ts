import { getActiveCatalog, type CatalogEntry, type BuilderRole, type SemanticType } from './semanticCatalog';

export interface SemanticSpan {
  start: number;
  end: number;
  text: string;
  entityId: string;
  semanticType: SemanticType;
  canonicalLabel: string;
  /** The matched substring from the user's text, with original casing preserved.
   *  Use this when rendering pills if you want to display the form the user typed
   *  rather than the canonical form. */
  displayLabel: string;
  confidence: number;
  roles: BuilderRole[];
  icon: string | null;
}

export interface PlanHints {
  trigger: string[];
  data: string[];
  intelligence: string[];
  asset: string[];
  logic: string[];
  system_update: string[];
  delivery: string[];
  [key: string]: string[];
}

export interface ParseResult {
  spans: SemanticSpan[];
  planHints: PlanHints;
}

interface Candidate {
  start: number;
  end: number;
  text: string;
  entry: CatalogEntry;
  confidence: number;
}

// Prepositions that boost confidence when immediately before a system name
const BOOSTING_PREPS = new Set(['in', 'from', 'to', 'via', 'on', 'using', 'with', 'into', 'through']);

export function parseSemanticEntities(rawText: string): ParseResult {
  if (!rawText.trim()) return { spans: [], planHints: emptyHints() };

  const lower = rawText.toLowerCase();
  const candidates: Candidate[] = [];

  for (const entry of getActiveCatalog()) {
    for (const alias of entry.aliases) {
      let searchFrom = 0;
      while (searchFrom < lower.length) {
        const idx = lower.indexOf(alias, searchFrom);
        if (idx === -1) break;

        const end = idx + alias.length;
        // Word boundary check
        const beforeOk = idx === 0 || /[\s,;:.!?()\-\/]/.test(lower[idx - 1]);
        const afterOk = end >= lower.length || /[\s,;:.!?()\-\/]/.test(lower[end]);

        if (beforeOk && afterOk) {
          let confidence = 0.7;
          const matchedText = rawText.slice(idx, end);

          // Boost: capitalize match (e.g. "Linear" not "linear")
          if (matchedText[0] === matchedText[0].toUpperCase() && matchedText[0] !== matchedText[0].toLowerCase()) {
            confidence += 0.15;
          }

          // Boost: preceded by a preposition
          if (idx >= 2) {
            const before = lower.slice(Math.max(0, idx - 12), idx).trim().split(/\s+/);
            const lastWord = before[before.length - 1];
            if (BOOSTING_PREPS.has(lastWord)) confidence += 0.1;
          }

          // Penalize: contextual entries matching negative phrases
          if (entry.autoHighlightPolicy === 'contextual' && entry.negativePhrases) {
            const windowStart = Math.max(0, idx - 20);
            const windowEnd = Math.min(lower.length, end + 20);
            const window = lower.slice(windowStart, windowEnd);
            for (const neg of entry.negativePhrases) {
              if (window.includes(neg)) {
                confidence -= 0.5;
                break;
              }
            }
          }

          // Priority boost for multi-word aliases
          if (alias.includes(' ')) confidence += 0.05;

          candidates.push({
            start: idx,
            end,
            text: matchedText,
            entry,
            confidence: Math.max(0, Math.min(1, confidence)),
          });
        }

        searchFrom = idx + 1;
      }
    }
  }

  // Filter low-confidence contextual matches
  const filtered = candidates.filter(c => {
    if (c.entry.autoHighlightPolicy === 'contextual' && c.confidence < 0.5) return false;
    return true;
  });

  // Sort by start position, then by length desc (longest match wins), then confidence desc
  filtered.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const lenDiff = (b.end - b.start) - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return b.confidence - a.confidence;
  });

  // Resolve overlaps: greedy longest-match-wins
  const resolved: Candidate[] = [];
  let lastEnd = -1;
  for (const c of filtered) {
    if (c.start >= lastEnd) {
      resolved.push(c);
      lastEnd = c.end;
    }
  }

  // Deduplicate same entity appearing multiple times - keep all positions but track unique for hints
  const spans: SemanticSpan[] = resolved.map(c => ({
    start: c.start,
    end: c.end,
    text: c.text,
    entityId: c.entry.id,
    semanticType: c.entry.type,
    canonicalLabel: c.entry.canonicalLabel,
    displayLabel: c.text,
    confidence: c.confidence,
    roles: c.entry.roles,
    icon: c.entry.icon,
  }));

  // Build plan hints
  const hints = emptyHints();
  const seen = new Set<string>();
  for (const span of spans) {
    if (seen.has(span.entityId)) continue;
    seen.add(span.entityId);
    for (const role of span.roles) {
      if (!hints[role].includes(span.canonicalLabel)) {
        hints[role].push(span.canonicalLabel);
      }
    }
  }

  return { spans, planHints: hints };
}

function emptyHints(): PlanHints {
  return { trigger: [], data: [], intelligence: [], asset: [], logic: [], system_update: [], delivery: [] };
}
