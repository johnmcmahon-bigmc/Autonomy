/**
 * Router Node v2 — Multi-Branch Traffic Controller
 *
 * All types, operator metadata, colour palette, and utility helpers for
 * the structured multi-branch Router node.  Imported by:
 *   - RouterBranchCard.tsx
 *   - RouterNodeModal.tsx
 *   - RouterNode.tsx
 *   - NodeConfigSidebar.tsx
 *   - variableResolver.ts (evaluateConditionRow / evaluateRouterBranch)
 */

// ── Operator types ─────────────────────────────────────────────────────────────

export type RouterOperator =
  // Numeric
  | 'is_more_than'
  | 'is_less_than'
  | 'is_exactly_num'
  | 'is_between'
  | 'is_at_least'
  | 'is_at_most'
  // Text
  | 'is_exactly_text'
  | 'contains_text'
  | 'starts_with'
  | 'is_not'
  // Date
  | 'is_before'
  | 'is_after'
  | 'was_in_last_days'
  // List / multi-value
  | 'is_any_of'
  | 'is_none_of'
  | 'has_any_value';

export type RouterDataType = 'number' | 'text' | 'date' | 'list';

// ── Condition row ──────────────────────────────────────────────────────────────

export interface RouterConditionRow {
  id: string;
  /** Dot-separated variable path, e.g. "hubspot.deal.value" */
  variableId: string;
  /** Human-readable label shown in the pill, e.g. "Deal Value" */
  variableLabel: string;
  /** Full token string, e.g. "{{hubspot.deal.value}}" */
  variableToken: string;
  /** Source group name for pill colour, e.g. "HubSpot" */
  variableGroup: string;
  operator: RouterOperator | '';
  /** Primary value for comparison */
  value: string;
  /** Second value used by is_between, is_any_of, is_none_of */
  valueTo?: string;
  /** Inferred from variableId; drives the operator dropdown */
  dataType: RouterDataType;
}

// ── Branch types ───────────────────────────────────────────────────────────────

export interface RouterBranch {
  id: string;
  handleLabel: string;
  conditionLogic: 'AND' | 'OR';
  conditions: RouterConditionRow[];
  isOtherwise: false;
}

export interface RouterOtherwiseBranch {
  id: 'otherwise';
  handleLabel: string;
  isOtherwise: true;
}

export type AnyRouterBranch = RouterBranch | RouterOtherwiseBranch;

// ── Node data shape ────────────────────────────────────────────────────────────

export interface RouterNodeData {
  label: string;
  /** Ordered list of branches; always ends with RouterOtherwiseBranch */
  branches: AnyRouterBranch[];
  /**
   * Mirror of branches.map(b => b.handleLabel) — kept in sync on every save
   * so RouterNode.tsx can read it without knowing about the branches structure
   * (backward-compatible with v1 which only had routes[]).
   */
  routes: string[];
}

// ── Operator metadata ──────────────────────────────────────────────────────────

export const OPERATOR_LABELS: Record<RouterOperator, string> = {
  is_more_than:    'is more than',
  is_less_than:    'is less than',
  is_exactly_num:  'is exactly',
  is_between:      'is between',
  is_at_least:     'is at least',
  is_at_most:      'is at most',
  is_exactly_text: 'is exactly',
  contains_text:   'contains text',
  starts_with:     'starts with',
  is_not:          'is not',
  is_before:       'is before',
  is_after:        'is after',
  was_in_last_days:'was in the last _ days',
  is_any_of:       'is any of',
  is_none_of:      'is none of',
  has_any_value:   'has any value',
};

export const OPERATORS_BY_TYPE: Record<RouterDataType, RouterOperator[]> = {
  number: ['is_more_than', 'is_less_than', 'is_exactly_num', 'is_between', 'is_at_least', 'is_at_most', 'has_any_value'],
  text:   ['is_exactly_text', 'contains_text', 'starts_with', 'is_not', 'is_any_of', 'is_none_of', 'has_any_value'],
  date:   ['is_before', 'is_after', 'was_in_last_days', 'has_any_value'],
  list:   ['is_any_of', 'is_none_of', 'has_any_value'],
};

/** Operators that need no value field (value input is hidden) */
export const NEEDS_NO_VALUE: RouterOperator[] = ['has_any_value'];

/** Operators that need two value fields or a comma-separated list */
export const NEEDS_TWO_VALUES: RouterOperator[] = ['is_between', 'is_any_of', 'is_none_of'];

// ── Route colour palette (20 slots) ───────────────────────────────────────────

/**
 * One colour per branch slot.  Index 0 is the "primary" green used by the
 * legacy IF branch.  The last entry (index 19) is the slate "Otherwise" grey.
 * RouterNode.tsx uses `ROUTE_COLORS[i % ROUTE_COLORS.length]`.
 */
export const ROUTE_COLORS: string[] = [
  '#52c49d', // 0 — primary green (legacy IF)
  '#0D4BA8', // 1
  '#594CE8', // 2
  '#594CE8', // 3
  '#c9201d', // 4
  '#52c49d', // 5
  '#52c49d', // 6
  '#594CE8', // 7
  '#c9201d', // 8
  '#594CE8', // 9
  '#52c49d', // 10
  '#594CE8', // 11
  '#594CE8', // 12
  '#52c49d', // 13
  '#0D4BA8', // 14
  '#594CE8', // 15
  '#c9201d', // 16
  '#594CE8', // 17
  '#52c49d', // 18
  '#918EB1', // 19 — slate (Otherwise)
];

// ── Utility helpers ────────────────────────────────────────────────────────────

/**
 * Best-effort data type inference from a variable token path.
 * Used to pre-select the operator dropdown category when a variable is picked.
 */
export function inferDataType(variableId: string): RouterDataType {
  if (/value|mrr|arr|revenue|amount|price|cost|count|votes|score|size/i.test(variableId)) {
    return 'number';
  }
  if (/date|timestamp|_at$|created|updated|closed/i.test(variableId)) {
    return 'date';
  }
  return 'text';
}

/**
 * Compact unique ID generator.  Matches the pattern used in AggregatorModal.tsx
 * so we don't introduce a new dependency (nanoid/uuid).
 */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/**
 * Source group → pill / dot colour map.  Mirrors `sourceGroupColor` in
 * AggregatorModal.tsx so branch pills look consistent with aggregator pills.
 */
export const GROUP_COLORS: Record<string, string> = {
  HubSpot:      '#594CE8',
  Linear:       '#594CE8',
  Trigger:      '#594CE8',
  Vee:          '#594CE8',
  Stripe:       '#594CE8',
  Productboard: '#52c49d',
  Flow:         '#594CE8',
  Intelligence: '#594CE8',
  GitHub:       '#323052',
  Notion:       '#000000',
  Jira:         '#0D4BA8',
  Amplitude:    '#0D4BA8',
  Pendo:        '#c9201d',
  Gong:         '#676597',
  Zendesk:      '#323052',
  Intercom:     '#0D4BA8',
  Gainsight:    '#594CE8',
  Google:       '#0D4BA8',
  Claude:       '#594CE8',
  OpenAI:       '#52c49d',
};

/** Returns a colour for a source group, falling back to muted purple. */
export function groupColor(group: string): string {
  return GROUP_COLORS[group] ?? '#594CE8';
}
