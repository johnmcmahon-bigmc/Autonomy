export interface PolicyDecisionPresentation {
  key: string;
  label: string;
  question: string;
  description?: string;
  outcomes: Array<{ key: string; label: string }>;
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function policyDecisionKey(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  const row = object(value);
  const key = firstText(row.decisionId, row.decision_id, row.key, row.id, row.name);
  return key || null;
}

export function humanisePolicyDecisionKey(key: string): string {
  const finalSegment = key.split('.').filter(Boolean).pop() ?? key;
  return finalSegment
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function outcomeRows(value: unknown): Array<{ key: string; label: string }> {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => {
    if (typeof entry === 'string') return { key: entry, label: humanisePolicyDecisionKey(entry) };
    const row = object(entry);
    const key = firstText(row.key, row.id, row.value, row.name, row.label);
    if (!key) return null;
    return { key, label: firstText(row.label, row.name) || humanisePolicyDecisionKey(key) };
  }).filter((entry): entry is { key: string; label: string } => Boolean(entry));
}

export function policyDecisionPresentation(key: string, modelDecisions: unknown[] = []): PolicyDecisionPresentation {
  const matched = modelDecisions.find((candidate) => policyDecisionKey(candidate) === key);
  const row = object(matched);
  const label = firstText(row.label, row.title, row.displayName, row.display_name)
    || humanisePolicyDecisionKey(key);
  const question = firstText(row.question, row.businessQuestion, row.business_question)
    || `What should happen for ${label.toLowerCase()}?`;
  const description = firstText(row.description, row.rationale, row.purpose) || undefined;
  const outcomes = outcomeRows(row.outcomes ?? row.results ?? row.routes);
  return { key, label, question, description, outcomes };
}

export function defaultPolicyOutcomeLabels() {
  return {
    allow: 'Continue',
    deny: 'Needs review',
  } as const;
}
