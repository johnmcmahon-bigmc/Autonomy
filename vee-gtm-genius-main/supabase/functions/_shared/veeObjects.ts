// ─────────────────────────────────────────────────────────────────────────────
// Vee GTM HQ ↔ Agent Flow Bridge — canonical object registry
//
// One source of truth for every GTM HQ artefact that the agent canvas can READ
// (Vee Data Source node) or WRITE (Vee Strategy Update node). Consumed by:
//   - star-executor (vee read + write branches)
//   - gtm-hq-writer (write dispatcher)
//   - src/lib/veeObjects.ts (client re-export)
//   - DataSourceNodeModal + SystemUpdateNodeModal (picker derivation)
//   - useGTMStrategyHealth (health scoring + labels)
//
// Edge-function files import from this exact path. Client files import via
// the re-export at src/lib/veeObjects.ts. Do not duplicate this data.
// ─────────────────────────────────────────────────────────────────────────────

export type VeeObjectKey =
  | 'icp'
  | 'personas'
  | 'positioning'
  | 'value_proposition'
  | 'messaging'
  | 'battlecards'
  | 'launch_plans'
  | 'enablement'
  | 'market_overview';

export type WriteMode = 'suggest' | 'draft_version' | 'patch_active';

export type SelectorSpec =
  | { kind: 'singleton' }
  | { kind: 'by_id'; id: string }
  | { kind: 'by_field'; field: string; value: string }
  | { kind: 'token'; token: string }; // resolves at runtime via {{...}}

export interface TokenSpec {
  path: string;          // dot-path within the fetched record, e.g. 'firmographics.industries'
  label: string;         // human-readable label for the picker
  schemaType: 'text' | 'number' | 'date' | 'list' | 'object';
  description?: string;
}

export interface FilterableField {
  field: string;
  label: string;
  schemaType: 'text' | 'number' | 'date' | 'list';
  /** Example values for picker hints (not enforced). */
  examples?: string[];
}

export interface ReadSpec {
  table: string;
  primaryKey: string;
  /**
   * singleton → exactly one record per product (icp_data, positioning active version, etc.)
   * list      → many records per product (personas, competitors, launches…)
   * derived   → no canonical table; assembled from other sources (market_overview)
   */
  cardinality: 'singleton' | 'list' | 'derived';
  /** Static filters applied to every read (e.g. status='active' for versioned objects). */
  activeFilter?: Record<string, unknown>;
  filterableFields: FilterableField[];
  /** Column to filter against when a lookback window is specified. */
  lookbackField?: string;
  /**
   * Tables that should be loaded alongside the parent and attached under
   * the given alias on each record (e.g. comp_battlecards → battlecard).
   */
  childTables?: Array<{
    table: string;
    parentKey: string;
    alias: string;
    cardinality: 'one' | 'many';
  }>;
}

export interface WriteSpec {
  /**
   * flat_upsert         → singleton or list table, direct UPDATE/UPSERT.
   * versioned           → has _versions / _suggestions / _history.
   * parent_with_children → top-level record + structured children (sections, tasks).
   * read_only           → no writes in this phase.
   */
  shape: 'flat_upsert' | 'versioned' | 'parent_with_children' | 'read_only';
  supportedModes: WriteMode[];
  defaultMode: WriteMode;
  /** Dot-paths that the agent can write to. Used for schema validation. */
  writableFields: string[];
  /** Native suggestions table if one already exists. Falls back to vee_suggestions. */
  suggestionsTable?: string;
  /** Native history/audit table if one already exists. */
  historyTable?: string;
  /** Edge function to delegate draft_version writes to (versioned objects). */
  delegateFunction?: string;
}

export interface VeeObjectSpec {
  key: VeeObjectKey;
  label: string;            // canonical display label
  shortLabel: string;       // short variant for chips (e.g. 'ICP', 'VP')
  description: string;
  /** GTM HQ deep link (e.g. '/icp'). */
  href: string;
  read: ReadSpec;
  write: WriteSpec;
  tokens: TokenSpec[];
}

// ── Completeness scorers ─────────────────────────────────────────────────────
// Each scorer takes a single record (or null/undefined) and returns 0–100.
// Lifted from useGTMStrategyHealth.tsx so both client + server can score.

function scoreIcp(record: unknown): number {
  if (!record || typeof record !== 'object') return 0;
  const r = record as Record<string, unknown>;
  const keys = ['firmographics', 'technographics', 'buying_process', 'psychographics'];
  const filled = keys.filter((k) => {
    const v = r[k];
    return v && typeof v === 'object' && Object.keys(v as Record<string, unknown>).length > 0;
  }).length;
  return Math.round((filled / keys.length) * 100);
}

function scorePositioning(record: unknown): number {
  if (!record || typeof record !== 'object') return 0;
  const data = ((record as Record<string, unknown>).data as Record<string, unknown>) ?? {};
  const keys = ['anchors', 'problem', 'arguments', 'differentiation_summary'];
  const filled = keys.filter((k) => {
    const v = data[k];
    if (!v) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    return Boolean(v);
  }).length;
  return Math.round((filled / keys.length) * 100);
}

function scoreMessaging(record: unknown): number {
  if (!record || typeof record !== 'object') return 0;
  const data = ((record as Record<string, unknown>).data as Record<string, unknown>) ?? {};
  const keys = ['propositions', 'value_pillars', 'competitive_positioning', 'channel_adaptations'];
  const filled = keys.filter((k) => {
    const v = data[k];
    if (!v) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.values(v as Record<string, unknown>).some(Boolean);
    return Boolean(v);
  }).length;
  return Math.round((filled / keys.length) * 100);
}

function scoreValueProposition(record: unknown): number {
  if (!record || typeof record !== 'object') return 0;
  const r = record as Record<string, unknown>;
  const arrayKeys = ['customer_pains', 'customer_gains', 'gain_creators', 'pain_relievers', 'product_features'];
  const arrayFilled = arrayKeys.filter((k) => Array.isArray(r[k]) && (r[k] as unknown[]).length > 0).length;
  const descFilled = r.description ? 1 : 0;
  return Math.round(((arrayFilled + descFilled) / (arrayKeys.length + 1)) * 100);
}

/** Count-based scorer: 0 ⇒ 0, 1 ⇒ 40, 2 ⇒ 70, 3+ ⇒ 100. */
function scoreByCount(count: number): number {
  if (count === 0) return 0;
  if (count >= 3) return 100;
  if (count === 2) return 70;
  return 40;
}

export const COMPLETENESS_SCORERS = {
  scoreIcp,
  scorePositioning,
  scoreMessaging,
  scoreValueProposition,
  scoreByCount,
} as const;

// ── The registry ─────────────────────────────────────────────────────────────

export const VEE_OBJECTS: Record<VeeObjectKey, VeeObjectSpec> = {
  icp: {
    key: 'icp',
    label: 'ICP',
    shortLabel: 'ICP',
    description: 'Ideal Customer Profile definition (firmographics, technographics, buying process, psychographics).',
    href: '/icp',
    read: {
      table: 'icp_data',
      primaryKey: 'id',
      cardinality: 'singleton',
      filterableFields: [],
      lookbackField: 'updated_at',
    },
    write: {
      shape: 'flat_upsert',
      supportedModes: ['suggest', 'patch_active'],
      defaultMode: 'patch_active',
      writableFields: ['firmographics', 'technographics', 'buying_process', 'psychographics'],
    },
    tokens: [
      { path: 'firmographics', label: 'Firmographics', schemaType: 'object', description: 'Industry, company size, geography, business model' },
      { path: 'firmographics.industries', label: 'Target industries', schemaType: 'list' },
      { path: 'firmographics.company_sizes', label: 'Company sizes', schemaType: 'list' },
      { path: 'firmographics.geographies', label: 'Geographies', schemaType: 'list' },
      { path: 'technographics', label: 'Technographics', schemaType: 'object' },
      { path: 'technographics.stack', label: 'Tech stack', schemaType: 'list' },
      { path: 'buying_process', label: 'Buying process', schemaType: 'object' },
      { path: 'buying_process.stages', label: 'Buying stages', schemaType: 'list' },
      { path: 'buying_process.committee', label: 'Buying committee', schemaType: 'list' },
      { path: 'buying_process.triggers', label: 'Triggers', schemaType: 'list' },
      { path: 'buying_process.disqualifiers', label: 'Disqualifiers', schemaType: 'list' },
      { path: 'psychographics', label: 'Psychographics', schemaType: 'object' },
      { path: 'psychographics.values', label: 'Values', schemaType: 'list' },
      { path: 'psychographics.pains', label: 'Pain points', schemaType: 'list' },
    ],
  },

  personas: {
    key: 'personas',
    label: 'Personas',
    shortLabel: 'Persona',
    description: 'Buyer persona cards — role, goals, pain points, channels.',
    href: '/personas',
    read: {
      table: 'personas',
      primaryKey: 'id',
      cardinality: 'list',
      filterableFields: [
        { field: 'role_title', label: 'Role title', schemaType: 'text', examples: ['CFO', 'VP Sales', 'CRO'] },
        { field: 'name', label: 'Persona name', schemaType: 'text' },
        { field: 'industry', label: 'Industry', schemaType: 'text' },
        { field: 'buyer_type', label: 'Buyer type', schemaType: 'text', examples: ['economic', 'technical', 'champion', 'user'] },
        { field: 'company_size', label: 'Company size', schemaType: 'text' },
      ],
      lookbackField: 'updated_at',
    },
    write: {
      shape: 'flat_upsert',
      supportedModes: ['suggest', 'patch_active'],
      defaultMode: 'patch_active',
      writableFields: [
        'name', 'role_title', 'description', 'industry', 'company_size',
        'experience_years', 'buyer_type', 'goals', 'pain_points',
        'responsibilities', 'preferred_channels',
      ],
    },
    tokens: [
      { path: 'name', label: 'Persona name', schemaType: 'text' },
      { path: 'role_title', label: 'Role title', schemaType: 'text' },
      { path: 'description', label: 'Description', schemaType: 'text' },
      { path: 'industry', label: 'Industry', schemaType: 'text' },
      { path: 'company_size', label: 'Company size', schemaType: 'text' },
      { path: 'buyer_type', label: 'Buyer type', schemaType: 'text' },
      { path: 'goals', label: 'Goals', schemaType: 'list' },
      { path: 'pain_points', label: 'Pain points', schemaType: 'list' },
      { path: 'responsibilities', label: 'Responsibilities', schemaType: 'list' },
      { path: 'preferred_channels', label: 'Channels', schemaType: 'list' },
    ],
  },

  positioning: {
    key: 'positioning',
    label: 'Positioning Canvas',
    shortLabel: 'Positioning',
    description: 'Strategic positioning — anchors, problem, arguments, differentiation.',
    href: '/positioning-canvas',
    read: {
      table: 'positioning_canvas_versions',
      primaryKey: 'id',
      cardinality: 'singleton',
      activeFilter: { status: 'active' },
      filterableFields: [],
      lookbackField: 'updated_at',
    },
    write: {
      shape: 'versioned',
      supportedModes: ['suggest', 'draft_version', 'patch_active'],
      defaultMode: 'suggest',
      writableFields: [
        'data.anchors', 'data.problem', 'data.arguments',
        'data.differentiation_summary', 'data.narratives',
      ],
      suggestionsTable: 'positioning_suggestions',
      historyTable: 'positioning_canvas_history',
      delegateFunction: 'gtm-positioning-strategy',
    },
    tokens: [
      { path: 'version', label: 'Version', schemaType: 'number' },
      { path: 'data.anchors', label: 'Anchors', schemaType: 'object' },
      { path: 'data.problem', label: 'Problem statement', schemaType: 'object' },
      { path: 'data.arguments', label: 'Arguments', schemaType: 'list' },
      { path: 'data.differentiation_summary', label: 'Differentiation summary', schemaType: 'text' },
      { path: 'data.narratives.one_liner', label: 'One-liner', schemaType: 'text' },
      { path: 'data.narratives.elevator_pitch', label: 'Elevator pitch', schemaType: 'text' },
      { path: 'data.narratives.long_form', label: 'Long-form narrative', schemaType: 'text' },
    ],
  },

  value_proposition: {
    key: 'value_proposition',
    label: 'Value Proposition',
    shortLabel: 'VP',
    description: 'Pains, gains, relievers, creators, features.',
    href: '/value-proposition',
    read: {
      table: 'value_propositions',
      primaryKey: 'id',
      cardinality: 'singleton',
      filterableFields: [],
      lookbackField: 'updated_at',
    },
    write: {
      shape: 'flat_upsert',
      supportedModes: ['suggest', 'patch_active'],
      defaultMode: 'patch_active',
      writableFields: [
        'name', 'tagline', 'description', 'customer_pains', 'customer_gains',
        'pain_relievers', 'gain_creators', 'product_features',
      ],
    },
    tokens: [
      { path: 'name', label: 'Name', schemaType: 'text' },
      { path: 'tagline', label: 'Tagline', schemaType: 'text' },
      { path: 'description', label: 'Description', schemaType: 'text' },
      { path: 'customer_pains', label: 'Customer pains', schemaType: 'list' },
      { path: 'customer_gains', label: 'Customer gains', schemaType: 'list' },
      { path: 'pain_relievers', label: 'Pain relievers', schemaType: 'list' },
      { path: 'gain_creators', label: 'Gain creators', schemaType: 'list' },
      { path: 'product_features', label: 'Product features', schemaType: 'list' },
    ],
  },

  messaging: {
    key: 'messaging',
    label: 'Messaging House',
    shortLabel: 'Messaging',
    description: 'Propositions, value pillars, competitive positioning, channel adaptations.',
    href: '/messaging',
    read: {
      table: 'messaging_house_versions',
      primaryKey: 'id',
      cardinality: 'singleton',
      activeFilter: { status: 'active' },
      filterableFields: [],
      lookbackField: 'updated_at',
    },
    write: {
      shape: 'versioned',
      supportedModes: ['suggest', 'draft_version', 'patch_active'],
      defaultMode: 'suggest',
      writableFields: [
        'data.propositions', 'data.value_pillars',
        'data.competitive_positioning', 'data.channel_adaptations',
      ],
      suggestionsTable: 'messaging_house_suggestions',
      historyTable: 'messaging_house_history',
      delegateFunction: 'gtm-messaging-house',
    },
    tokens: [
      { path: 'version', label: 'Version', schemaType: 'number' },
      { path: 'data.propositions', label: 'Propositions', schemaType: 'object', description: 'Short/medium/long propositions' },
      { path: 'data.propositions.short', label: 'Short proposition', schemaType: 'text' },
      { path: 'data.propositions.medium', label: 'Medium proposition', schemaType: 'text' },
      { path: 'data.propositions.long', label: 'Long proposition', schemaType: 'text' },
      { path: 'data.value_pillars', label: 'Value pillars', schemaType: 'list' },
      { path: 'data.competitive_positioning', label: 'Competitive positioning', schemaType: 'list' },
      { path: 'data.channel_adaptations', label: 'Channel adaptations', schemaType: 'list' },
    ],
  },

  battlecards: {
    key: 'battlecards',
    label: 'Competitor Battlecards',
    shortLabel: 'Battlecard',
    description: 'Per-competitor battlecards with strengths, weaknesses, objection handling.',
    href: '/battlecards',
    read: {
      table: 'competitors',
      primaryKey: 'id',
      cardinality: 'list',
      filterableFields: [
        { field: 'name', label: 'Competitor name', schemaType: 'text', examples: ['Gong', 'Clari', 'Salesloft'] },
        { field: 'category', label: 'Category', schemaType: 'text' },
        { field: 'threat_score', label: 'Threat score (0–10)', schemaType: 'number' },
      ],
      lookbackField: 'updated_at',
      childTables: [
        { table: 'comp_battlecards', parentKey: 'competitor_id', alias: 'battlecard', cardinality: 'one' },
        { table: 'comp_battlecard_sections', parentKey: 'competitor_id', alias: 'sections', cardinality: 'many' },
      ],
    },
    write: {
      shape: 'parent_with_children',
      supportedModes: ['suggest', 'patch_active'],
      defaultMode: 'patch_active',
      writableFields: [
        'description', 'threat_score', 'market_penetration', 'functional_breadth',
        'ability_to_execute', 'innovation_pace', 'brand_strength', 'category', 'tags',
        // battlecard fields
        'battlecard.summary', 'battlecard.win_strategy', 'battlecard.lose_traps',
        // sections
        'sections.*.content_md', 'sections.*.confidence', 'sections.*.sources',
      ],
    },
    tokens: [
      { path: 'name', label: 'Competitor name', schemaType: 'text' },
      { path: 'description', label: 'Competitor description', schemaType: 'text' },
      { path: 'website_url', label: 'Website URL', schemaType: 'text' },
      { path: 'threat_score', label: 'Threat score', schemaType: 'number' },
      { path: 'market_penetration', label: 'Market penetration', schemaType: 'number' },
      { path: 'functional_breadth', label: 'Functional breadth', schemaType: 'number' },
      { path: 'category', label: 'Category', schemaType: 'text' },
      { path: 'battlecard.summary', label: 'Battlecard summary', schemaType: 'text' },
      { path: 'battlecard.win_strategy', label: 'Win strategy', schemaType: 'text' },
      { path: 'battlecard.lose_traps', label: 'Lose traps', schemaType: 'text' },
      { path: 'sections', label: 'All sections', schemaType: 'list' },
    ],
  },

  launch_plans: {
    key: 'launch_plans',
    label: 'GTM Launches',
    shortLabel: 'Launch',
    description: 'Launch plan with phases, tasks, channels, messaging, risks.',
    href: '/launch-plan',
    read: {
      table: 'launches',
      primaryKey: 'id',
      cardinality: 'list',
      filterableFields: [
        { field: 'name', label: 'Launch name', schemaType: 'text' },
        { field: 'status', label: 'Status', schemaType: 'text', examples: ['planning', 'in_progress', 'launched', 'completed'] },
        { field: 'launch_owner_id', label: 'Owner', schemaType: 'text' },
      ],
      lookbackField: 'updated_at',
      childTables: [
        { table: 'launch_tasks', parentKey: 'launch_id', alias: 'tasks', cardinality: 'many' },
        { table: 'launch_messaging', parentKey: 'launch_id', alias: 'messaging', cardinality: 'many' },
        { table: 'launch_risks', parentKey: 'launch_id', alias: 'risks', cardinality: 'many' },
      ],
    },
    write: {
      shape: 'parent_with_children',
      supportedModes: ['suggest', 'patch_active'],
      defaultMode: 'patch_active',
      writableFields: [
        // top-level
        'name', 'description', 'launch_date', 'status', 'metadata', 'launch_owner_id',
        // child-table creates (each takes an array of row objects)
        'tasks.create', 'messaging.create', 'risks.create',
        // child-table per-row updates (id-keyed wildcards)
        'tasks.*.title', 'tasks.*.status', 'tasks.*.owner_id', 'tasks.*.due_date',
        'messaging.*.channel', 'messaging.*.content', 'messaging.*.status',
        'risks.*.title', 'risks.*.severity', 'risks.*.mitigation', 'risks.*.status',
      ],
    },
    tokens: [
      { path: 'name', label: 'Launch name', schemaType: 'text' },
      { path: 'description', label: 'Description', schemaType: 'text' },
      { path: 'launch_date', label: 'Launch date', schemaType: 'date' },
      { path: 'status', label: 'Status', schemaType: 'text' },
      { path: 'launch_owner_id', label: 'Owner', schemaType: 'text' },
      { path: 'metadata', label: 'Metadata (JSON)', schemaType: 'object' },
      { path: 'tasks', label: 'Tasks', schemaType: 'list' },
      { path: 'messaging', label: 'Messaging', schemaType: 'list' },
      { path: 'risks', label: 'Risks', schemaType: 'list' },
    ],
  },

  enablement: {
    key: 'enablement',
    label: 'Enablement Folder',
    shortLabel: 'Enablement',
    description: 'Sales/marketing enablement assets — collateral, packs, performance.',
    href: '/enablement',
    read: {
      table: 'enablement_assets',
      primaryKey: 'id',
      cardinality: 'list',
      activeFilter: { is_active: true },
      filterableFields: [
        { field: 'title', label: 'Asset title', schemaType: 'text' },
        { field: 'file_type', label: 'File type', schemaType: 'text', examples: ['pdf', 'pptx', 'docx', 'video'] },
        { field: 'tags', label: 'Tags', schemaType: 'list' },
        { field: 'persona_tags', label: 'Persona tags', schemaType: 'list' },
        { field: 'stage_tags', label: 'Stage tags', schemaType: 'list' },
      ],
      lookbackField: 'updated_at',
    },
    write: {
      shape: 'parent_with_children',
      supportedModes: ['suggest', 'patch_active'],
      defaultMode: 'patch_active',
      writableFields: [
        'title', 'description', 'file_type', 'file_url', 'tags',
        'persona_tags', 'stage_tags', 'launch_ids',
      ],
    },
    tokens: [
      { path: 'title', label: 'Title', schemaType: 'text' },
      { path: 'description', label: 'Description', schemaType: 'text' },
      { path: 'file_type', label: 'File type', schemaType: 'text' },
      { path: 'file_url', label: 'File URL', schemaType: 'text' },
      { path: 'tags', label: 'Tags', schemaType: 'list' },
      { path: 'persona_tags', label: 'Persona tags', schemaType: 'list' },
      { path: 'stage_tags', label: 'Stage tags', schemaType: 'list' },
      { path: 'download_count', label: 'Download count', schemaType: 'number' },
      { path: 'view_count', label: 'View count', schemaType: 'number' },
    ],
  },

  market_overview: {
    key: 'market_overview',
    label: 'Market Overview',
    shortLabel: 'Market',
    description: 'Market intelligence derived from connected integrations and knowledge base.',
    href: '/intelligence',
    read: {
      // No canonical table — assembled from integration_sources + knowledge_entities at runtime
      table: 'knowledge_entities',
      primaryKey: 'id',
      cardinality: 'derived',
      activeFilter: { entity_type: 'market_signal' },
      filterableFields: [
        { field: 'source_system', label: 'Source system', schemaType: 'text' },
      ],
      lookbackField: 'created_at',
    },
    write: {
      shape: 'read_only',
      supportedModes: [],
      defaultMode: 'suggest',
      writableFields: [],
    },
    tokens: [
      { path: 'summary', label: 'Market summary', schemaType: 'text' },
      { path: 'signals', label: 'Recent signals', schemaType: 'list' },
      { path: 'trends', label: 'Trends', schemaType: 'list' },
    ],
  },
};

// ── Ordered list (for picker UIs) ────────────────────────────────────────────
export const VEE_OBJECT_KEYS: VeeObjectKey[] = [
  'icp', 'personas', 'positioning', 'value_proposition',
  'messaging', 'battlecards', 'launch_plans', 'enablement', 'market_overview',
];

// ── Legacy aliases ──────────────────────────────────────────────────────────
// Old node configs (pre-registry) used different IDs in SYSTEM_CONFIGS.vee.
// Map them through so saved star_definitions continue to work.
export const VEE_OBJECT_ALIASES: Record<string, VeeObjectKey> = {
  persona: 'personas',
  gtm_launch: 'launch_plans',
  market: 'market_overview',
  battlecard: 'battlecards',
  // Data Source modal SOURCE_REGISTRY.Vee.objects display keys
  'Positioning Canvas': 'positioning',
  'Messaging House': 'messaging',
  'Sales Enablement': 'enablement',
  'Launch Plans': 'launch_plans',
  Personas: 'personas',
  Battlecards: 'battlecards',
  ICP: 'icp',
};

// ── Convenience lookups ──────────────────────────────────────────────────────
export function getVeeObjectSpec(key: VeeObjectKey): VeeObjectSpec {
  const spec = VEE_OBJECTS[key];
  if (!spec) throw new Error(`Unknown VeeObjectKey: ${key}`);
  return spec;
}

/** Resolve a possibly-legacy key into the canonical VeeObjectKey. */
export function canonicalObjectKey(value: string): VeeObjectKey | null {
  if (value in VEE_OBJECTS) return value as VeeObjectKey;
  if (value in VEE_OBJECT_ALIASES) return VEE_OBJECT_ALIASES[value];
  return null;
}

export function isVeeObjectKey(value: string): value is VeeObjectKey {
  return value in VEE_OBJECTS || value in VEE_OBJECT_ALIASES;
}

/**
 * Compute the typed token strings for a given Vee object, prefixed with
 * a node-id namespace. Used by the variable picker to produce per-canvas-node
 * token suggestions like `{{datasource.vee-1.firmographics.industries}}`.
 */
export function buildTokensForNode(
  objectKey: VeeObjectKey,
  nodeId: string,
): Array<{ token: string; label: string; schemaType: TokenSpec['schemaType']; description?: string }> {
  const spec = getVeeObjectSpec(objectKey);
  return [
    { token: `{{datasource.${nodeId}.output}}`, label: 'Raw output (JSON)', schemaType: 'text', description: 'Full JSON of all returned records' },
    { token: `{{datasource.${nodeId}.count}}`, label: 'Record count', schemaType: 'number' },
    ...spec.tokens.map((t) => ({
      token: `{{datasource.${nodeId}.${t.path}}}`,
      label: t.label,
      schemaType: t.schemaType,
      description: t.description,
    })),
  ];
}

/** Convert a lookback string ('7d', '30d', '90d', 'all') to a millisecond cutoff. */
export function lookbackToCutoffMs(lookback: string | undefined | null): number | null {
  if (!lookback || lookback === 'all') return null;
  const m = lookback.match(/^(\d+)d$/);
  if (!m) return null;
  return parseInt(m[1], 10) * 86_400_000;
}

/** Convert a lookback to an ISO date cutoff. */
export function lookbackToCutoffIso(lookback: string | undefined | null): string | null {
  const ms = lookbackToCutoffMs(lookback);
  if (ms === null) return null;
  return new Date(Date.now() - ms).toISOString();
}
