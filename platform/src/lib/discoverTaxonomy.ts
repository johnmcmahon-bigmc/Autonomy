import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';

// ═══════════════════════════════════════════════════════════════════════════════
// JTBD (Jobs-To-Be-Done) Discovery Taxonomy
// Two parent questions: "What do you want to do?" and "What role do you do?"
// ═══════════════════════════════════════════════════════════════════════════════

// ── Intent Groups (What do you want to do?) ──────────────────────────────────

export interface IntentGroup {
  label: string;
  /** Icon key — maps to a custom SVG in DiscoverSidebar */
  icon: string;
  items: string[];
}

export const INTENT_GROUPS: IntentGroup[] = [
  {
    label: 'Grow Revenue & Pipeline',
    icon: 'grow-revenue',
    items: [
      'Revive stalled deals',
      'Score & enrich leads',
      'Accelerate sales velocity',
      'Increase ACV',
    ],
  },
  {
    label: 'Protect & Retain Customers',
    icon: 'protect-retain',
    items: [
      'Predict & prevent churn',
      'Protect existing revenue',
      'Flag payment failures',
      'Accelerate SLA responses',
    ],
  },
  {
    label: 'Align Product & Strategy',
    icon: 'align-strategy',
    items: [
      'Automate battlecards & decks',
      'Draft PRDs & release notes',
      'Automate status updates',
      'Accelerate time-to-market',
    ],
  },
  {
    label: 'Optimise Operations',
    icon: 'optimise-ops',
    items: [
      'Extract meeting insights',
      'Automate ICP refinement',
      'Optimise OpEx & burn rate',
    ],
  },
];

/** Flat list of all intent items for quick lookups */
export const ALL_INTENT_ITEMS = INTENT_GROUPS.flatMap(g => g.items);

/** Map from item → parent group label */
export const INTENT_ITEM_TO_GROUP: Record<string, string> = {};
for (const g of INTENT_GROUPS) {
  for (const item of g.items) {
    INTENT_ITEM_TO_GROUP[item] = g.label;
  }
}

// ── Role Groups (What role do you do?) ───────────────────────────────────────

export interface RoleGroup {
  label: string;
  /** Icon key — maps to a custom SVG in DiscoverSidebar */
  icon: string;
  items: string[];
}

export const ROLE_GROUPS: RoleGroup[] = [
  {
    label: 'Executive Leadership',
    icon: 'exec-leadership',
    items: ['CEO', 'COO'],
  },
  {
    label: 'Sales & Revenue',
    icon: 'sales-revenue',
    items: ['VP of Sales', 'RevOps', 'Sales Enablement'],
  },
  {
    label: 'Product & Marketing',
    icon: 'product-marketing',
    items: ['Product Management', 'Product Marketing'],
  },
  {
    label: 'Customer Experience',
    icon: 'customer-experience',
    items: ['Customer Success'],
  },
];

/** Flat list of all role items */
export const ALL_ROLE_ITEMS = ROLE_GROUPS.flatMap(g => g.items);

/** Map from role item → parent group label */
export const ROLE_ITEM_TO_GROUP: Record<string, string> = {};
for (const g of ROLE_GROUPS) {
  for (const item of g.items) {
    ROLE_ITEM_TO_GROUP[item] = g.label;
  }
}

// ── Collections ──────────────────────────────────────────────────────────────
//
// Curated collections group agents around a single GTM narrative (e.g. the
// AI-Native GTM Playbooks set added 2026-05-15). Each entry maps the public
// collection name stored on `star_library.collection` to its sidebar label.

export interface CollectionItem {
  /** Value stored in `star_library.collection` */
  value: string;
  /** Display label shown in the sidebar filter */
  label: string;
}

export const COLLECTION_ITEMS: CollectionItem[] = [
  { value: 'AI-Native GTM Playbooks', label: 'AI-Native GTM Playbooks' },
];

// ── Filter State ─────────────────────────────────────────────────────────────

export interface DiscoverFilterState {
  search: string;
  /** Selected intent sub-item (e.g. "Revive stalled deals") or parent group (e.g. "Grow Revenue & Pipeline") */
  intent: string | null;
  /** Selected role sub-item (e.g. "RevOps") or parent group (e.g. "Sales & Revenue") */
  role: string | null;
  /** Selected collection value (matches `star_library.collection`). */
  collection: string | null;
}

export const EMPTY_FILTERS: DiscoverFilterState = {
  search: '',
  intent: null,
  role: null,
  collection: null,
};

export function hasActiveFilters(f: DiscoverFilterState): boolean {
  return !!(f.search || f.intent || f.role || f.collection);
}

// ── Filter Logic ─────────────────────────────────────────────────────────────

/** Keywords per intent sub-item, matched against agent name + description + cost_of_inaction */
const INTENT_KEYWORDS: Record<string, string[]> = {
  'Revive stalled deals':         ['stall', 'revive', 'dormant', 'dead deal', 'cold pipeline', 'ghosted', 'win-back', 'pipeline reviv'],
  'Score & enrich leads':         ['score', 'enrich', 'lead', 'qualify', 'intent', 'inbound', 'prospect', 'firmographic'],
  'Accelerate sales velocity':    ['velocity', 'pipeline', 'accelerat', 'deal cycle', 'forecast', 'close rate', 'win rate', 'sales intel'],
  'Increase ACV':                 ['acv', 'contract value', 'upsell', 'expansion', 'cross-sell', 'pricing', 'proposal', 'enterprise'],
  'Predict & prevent churn':      ['churn', 'attrition', 'retention', 'cancel', 'risk', 'health score', 'predict', 'at-risk'],
  'Protect existing revenue':     ['protect', 'revenue sentinel', 'renewal', 'defend', 'arr', 'existing revenue', 'retain'],
  'Flag payment failures':        ['payment', 'invoice', 'billing', 'dunning', 'fail', 'stripe', 'chargeback', 'fraud'],
  'Accelerate SLA responses':     ['sla', 'response time', 'ticket', 'escalat', 'support', 'triage', 'p1', 'priority'],
  'Automate battlecards & decks': ['battlecard', 'competitor', 'competitive', 'deck', 'slide', 'pitch', 'presentation'],
  'Draft PRDs & release notes':   ['prd', 'release note', 'changelog', 'feature doc', 'spec', 'user story'],
  'Automate status updates':      ['status update', 'standup', 'sync', 'okr', 'goal track', 'cross-system', 'digest'],
  'Accelerate time-to-market':    ['time-to-market', 'launch', 'ship', 'sprint', 'roadmap', 'capacity', 'velocity'],
  'Extract meeting insights':     ['meeting', 'call', 'transcript', 'insight', 'recap', 'follow-up', 'action item'],
  'Automate ICP refinement':      ['icp', 'ideal customer', 'persona', 'segment', 'target market', 'firmograph'],
  'Optimise OpEx & burn rate':    ['opex', 'burn rate', 'cost', 'efficiency', 'reconcil', 'compliance', 'audit', 'territory'],
};

/** Keywords per intent GROUP, for group-level filtering */
const INTENT_GROUP_KEYWORDS: Record<string, string[]> = {
  'Grow Revenue & Pipeline':     ['revenue', 'pipeline', 'deal', 'lead', 'prospect', 'sales', 'acv', 'close', 'outbound'],
  'Protect & Retain Customers':  ['churn', 'retain', 'protect', 'renew', 'health', 'payment', 'sla', 'escalat', 'risk'],
  'Align Product & Strategy':    ['product', 'strategy', 'roadmap', 'battlecard', 'launch', 'prd', 'release', 'competitor'],
  'Optimise Operations':         ['operation', 'automat', 'efficiency', 'meeting', 'icp', 'opex', 'report', 'admin'],
};

function matchesIntent(agent: StarLibraryAgent, intentFilter: string): boolean {
  // If agent has a jtbd_intent column, use it for exact matching first
  if (agent.jtbd_intent) {
    // Group-level match: filter is a parent group label
    if (agent.jtbd_intent === intentFilter) return true;
    // Sub-item match: check if the item belongs to the agent's intent group
    const parentGroup = INTENT_ITEM_TO_GROUP[intentFilter];
    if (parentGroup && agent.jtbd_intent === parentGroup) return true;
  }

  // Fallback: keyword-based matching for agents without jtbd_intent
  const text = [
    agent.name,
    agent.description ?? '',
    agent.cost_of_inaction ?? '',
    ...(agent.semantic_synonyms ?? []),
  ].join(' ').toLowerCase();

  // Check if it's a sub-item filter
  const subKeywords = INTENT_KEYWORDS[intentFilter];
  if (subKeywords) {
    return subKeywords.some(kw => text.includes(kw.toLowerCase()));
  }

  // Check if it's a group-level filter
  const groupKeywords = INTENT_GROUP_KEYWORDS[intentFilter];
  if (groupKeywords) {
    return groupKeywords.some(kw => text.includes(kw.toLowerCase()));
  }

  return false;
}

/** Keywords per role item, matched against target_roles + primary_beneficiary */
const ROLE_KEYWORDS: Record<string, string[]> = {
  'CEO':                ['ceo', 'c-suite', 'exec', 'founder', 'chief executive'],
  'COO':                ['coo', 'operations', 'ops leader'],
  'VP of Sales':        ['vp of sales', 'vp sales', 'sales', 'sdr', 'ae', 'account executive', 'sales manager', 'cro'],
  'RevOps':             ['revops', 'revenue ops', 'revenue operations', 'deal desk', 'finance'],
  'Sales Enablement':   ['sales enablement', 'enablement'],
  'Product Management': ['product management', 'product', 'pm', 'product manager', 'head of product', 'cto'],
  'Product Marketing':  ['product marketing', 'pmm', 'marketing', 'growth'],
  'Customer Success':   ['customer success', 'cs', 'csm', 'success', 'support', 'account manager'],
};

/** Keywords per role GROUP */
const ROLE_GROUP_KEYWORDS: Record<string, string[]> = {
  'Executive Leadership': ['ceo', 'coo', 'c-suite', 'exec', 'founder', 'board'],
  'Sales & Revenue':      ['sales', 'revops', 'revenue', 'sdr', 'ae', 'enablement', 'deal desk', 'cro', 'quota'],
  'Product & Marketing':  ['product', 'marketing', 'pmm', 'engineering', 'design', 'growth'],
  'Customer Experience':  ['customer', 'success', 'support', 'csm', 'onboard', 'retention'],
};

function matchesRole(agent: StarLibraryAgent, roleFilter: string): boolean {
  // If agent has a jtbd_role column, use it for exact matching first
  if (agent.jtbd_role) {
    // Group-level match
    if (agent.jtbd_role === roleFilter) return true;
    // Sub-item match: check if the item belongs to the agent's role group
    const parentGroup = ROLE_ITEM_TO_GROUP[roleFilter];
    if (parentGroup && agent.jtbd_role === parentGroup) return true;
  }

  // Fallback: keyword-based matching for agents without jtbd_role
  const agentRoles = (agent.target_roles ?? []).map(r => r.toLowerCase());
  const beneficiary = (agent.primary_beneficiary ?? '').toLowerCase();
  const haystack = [...agentRoles, beneficiary].join(' ');

  // Check sub-item
  const subKeywords = ROLE_KEYWORDS[roleFilter];
  if (subKeywords) {
    return subKeywords.some(kw => haystack.includes(kw.toLowerCase()));
  }

  // Check group-level
  const groupKeywords = ROLE_GROUP_KEYWORDS[roleFilter];
  if (groupKeywords) {
    return groupKeywords.some(kw => haystack.includes(kw.toLowerCase()));
  }

  return false;
}

function matchesSearch(agent: StarLibraryAgent, query: string): boolean {
  const q = query.toLowerCase().trim();
  if (!q) return true;
  const haystack = `${agent.name} ${agent.description ?? ''} ${agent.category} ${agent.cost_of_inaction ?? ''}`.toLowerCase();
  return q.split(/\s+/).every(token => haystack.includes(token));
}

function matchesCollection(agent: StarLibraryAgent, collection: string): boolean {
  return (agent.collection ?? null) === collection;
}

export function applyDiscoverFilters(
  agents: StarLibraryAgent[],
  filters: DiscoverFilterState,
): StarLibraryAgent[] {
  return agents.filter(agent => {
    if (!matchesSearch(agent, filters.search)) return false;
    if (filters.intent && !matchesIntent(agent, filters.intent)) return false;
    if (filters.role && !matchesRole(agent, filters.role)) return false;
    if (filters.collection && !matchesCollection(agent, filters.collection)) return false;
    return true;
  });
}
