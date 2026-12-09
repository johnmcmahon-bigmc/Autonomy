/**
 * Intent-driven semantic scoring engine for agent discovery.
 *
 * Tokenizes the user's query, strips stop words, and scores each agent
 * across multiple metadata fields with different weights. Supports
 * zero-state pill filters by role and business metric.
 */

import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';

// ── Zero-state pill constants ────────────────────────────────────────────────

// ── JTBD Intent pills (What do you want to do?) ─────────────────────────────
export const INTENT_PILLS = [
  'Grow Revenue',
  'Protect Customers',
  'Product Strategy',
  'Optimise Ops',
] as const;

// ── JTBD Role pills (What role do you do?) ──────────────────────────────────
export const ROLE_PILLS = [
  'Executive',
  'Sales & Revenue',
  'Product & Marketing',
  'Customer Success',
] as const;

// ── Scoring ──────────────────────────────────────────────────────────────────

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'my', 'me', 'i', 'we', 'our', 'to', 'for', 'and',
  'in', 'of', 'that', 'make', 'help', 'want', 'need', 'can', 'do', 'get',
  'with', 'is', 'it', 'so', 'be', 'how', 'what', 'find', 'show',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOP_WORDS.has(w));
}

/** Check if any token in `tokens` appears as a substring in `target` (lowercased) */
function tokenMatchCount(tokens: string[], values: string[]): number {
  if (!values.length) return 0;
  const haystack = values.join(' ').toLowerCase();
  return tokens.filter(t => haystack.includes(t)).length;
}

/** Check if the full query phrase appears as a substring in concatenated values */
function phraseMatch(query: string, values: string[]): boolean {
  if (!values.length) return false;
  return values.join(' ').toLowerCase().includes(query.toLowerCase().trim());
}

export interface ScoredAgent extends StarLibraryAgent {
  _score: number;
}

/**
 * Score and rank agents against a search query.
 * Returns agents sorted by score (desc), then value_score (desc).
 * Only agents with score > 0 are returned.
 */
export function scoreAgents(
  agents: StarLibraryAgent[],
  query: string,
): ScoredAgent[] {
  const q = query.trim();
  if (!q) return [];

  const tokens = tokenize(q);
  if (!tokens.length) return [];

  const qLower = q.toLowerCase();

  const scored: ScoredAgent[] = [];

  for (const agent of agents) {
    let score = 0;

    // Name: high weight
    const nameLower = agent.name.toLowerCase();
    if (nameLower.includes(qLower)) {
      score += 10;
    } else {
      score += tokenMatchCount(tokens, [agent.name]) * 6;
    }

    // Semantic synonyms: the intent bridge
    const synonyms = (agent.semantic_synonyms ?? []) as string[];
    score += tokenMatchCount(tokens, synonyms) * 7;
    if (phraseMatch(q, synonyms)) score += 5;

    // Target metrics
    const metrics = (agent.target_metrics ?? []) as string[];
    score += tokenMatchCount(tokens, metrics) * 8;

    // Target roles
    const roles = (agent.target_roles ?? []) as string[];
    score += tokenMatchCount(tokens, roles) * 8;

    // Primary beneficiary
    if (agent.primary_beneficiary) {
      score += tokenMatchCount(tokens, [agent.primary_beneficiary]) * 5;
    }

    // Category
    score += tokenMatchCount(tokens, [agent.category]) * 4;

    // Description: low weight but broad coverage
    if (agent.description) {
      score += tokenMatchCount(tokens, [agent.description]) * 3;
    }

    if (score > 0) {
      scored.push({ ...agent, _score: score });
    }
  }

  // Sort by score desc, then value_score desc for tie-break
  scored.sort((a, b) => b._score - a._score || b.value_score - a.value_score);

  return scored;
}
