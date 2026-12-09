import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';
import type { StarDefinition } from '@/types/stars';
import { integrationIcons, normalizeNodeSource } from '@/lib/integrationIcons';

// QA round 8 — Think / Asset / Logic nodes encode the vendor in a `provider`
// field that uses short engineering slugs (`anthropic`, `openai`, …). These
// slugs don't round-trip through `normalizeNodeSource` (which keys on the
// user-facing names like "Claude" or "Gemini"), so we map them explicitly to
// the canonical `integrationIcons` key here before normalising.
const PROVIDER_TO_INTEGRATION: Record<string, string> = {
  anthropic:  'Claude',
  openai:     'OpenAI',
  google:     'Gemini',
  gemini:     'Gemini',
  heygen:     'HeyGen',
  elevenlabs: 'ElevenLabs',
  synthesia:  'Synthesia',
  gamma:      'Gamma',
  word:       'Word',
  powerpoint: 'PowerPoint',
};

// ── Direction mapping (library free-text → star_definitions enum) ────────────

export const DIRECTION_MAP: Record<string, string> = {
  'CRM -> Internal':              'sales_to_product',
  'External -> CRM':              'marketing_to_product',
  'CRM -> CRM':                   'sales_to_product',
  'Sales -> Product':             'sales_to_product',
  'Product -> Engineering':       'product_to_marketing',
  'Engineering -> Customer Success': 'cross_functional',
  'Finance -> CRM':               'cross_functional',
  'Finance -> Customer Success':  'cross_functional',
  'Finance -> Product':           'cross_functional',
  'Finance -> Finance':           'cross_functional',
  'Finance -> Internal':          'cross_functional',
  'Finance -> Executive':         'cross_functional',
  'Cross-Functional -> Executive':'cross_functional',
  'HR -> Internal':               'cross_functional',
  'Internal -> Engineering':      'cross_functional',
  'Internal -> Sales':            'cross_functional',
  'Internal -> Internal':         'cross_functional',
  'Internal -> Operations':       'cross_functional',
  'Internal -> Support':          'cross_functional',
  'Internal -> Media':            'cross_functional',
  'Engineering -> Engineering':   'cross_functional',
  'Engineering -> Product':       'cross_functional',
  'Engineering -> Sales':         'cross_functional',
  'Engineering -> SecOps':        'cross_functional',
  'Engineering -> QA':            'cross_functional',
  'Engineering -> Executive':     'cross_functional',
  'Product -> Internal':          'product_to_marketing',
  'Product -> Legal':             'product_to_marketing',
  'Product -> CRM':               'product_to_marketing',
  'Product -> Executive':         'product_to_marketing',
  'Product -> Sales':             'product_to_marketing',
  'Support -> Engineering':       'cross_functional',
  'Support -> Internal':          'cross_functional',
  'Support -> CRM':               'cross_functional',
  'Support -> Executive':         'cross_functional',
  'CRM -> Customer Success':      'sales_to_product',
  'CRM -> Finance':               'cross_functional',
  'CRM -> Executive':             'cross_functional',
  'CRM -> SDR':                   'sales_to_product',
  'CRM -> Sales':                 'sales_to_product',
  'CRM -> Media':                 'marketing_to_product',
  'External -> Internal':         'marketing_to_product',
  'External -> Product':          'marketing_to_product',
  'External -> Support':          'cross_functional',
  'External -> Media':            'marketing_to_product',
  'External -> Sales':            'sales_to_product',
};

export function mapDirection(dir: string): string {
  return DIRECTION_MAP[dir] ?? 'cross_functional';
}

// ── Convert library agent → StarDefinition (for canvas preview) ──────────────

export function libraryAgentToStarDef(agent: StarLibraryAgent): StarDefinition {
  return {
    id: agent.id,
    organization_id: '',
    product_id: '',
    name: agent.name,
    description: agent.description ?? '',
    direction: mapDirection(agent.direction) as StarDefinition['direction'],
    trigger_type: agent.trigger_type as StarDefinition['trigger_type'],
    trigger_config: {},
    context_scope: (agent.context_scope as string[]) ?? [],
    action_chain: [],
    autonomy_level: 'auto',
    delivery_channels: (agent.delivery_channels as string[]) ?? [],
    enabled: false,
    canvas_data: (agent as any).canvas_data ?? null,
    brand_voice_uk: false,
    created_by: '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

// ── Icon extraction ──────────────────────────────────────────────────────────

export function getAgentIcons(agent: StarLibraryAgent): string[] {
  const all = [...(agent.context_scope ?? []), ...(agent.delivery_channels ?? [])];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of all) {
    if (!seen.has(name) && integrationIcons[name]) {
      seen.add(name);
      result.push(name);
    }
  }
  return result.slice(0, 6);
}

// ── Canvas-aware app extraction (QA round 8) ─────────────────────────────────
//
// `context_scope` + `delivery_channels` only capture systems the library row
// *declares*. They don't include vendors introduced inside the canvas itself
// — e.g. the Claude model chosen on a Think node, or a HubSpot data-source
// node that isn't reflected in `context_scope`. The preview modal listed one
// app when four were actually wired up.
//
// This helper walks the saved React Flow nodes and probes every field that's
// known to carry a platform identifier, then normalises each candidate to
// the canonical `integrationIcons` key and dedupes.
function resolveCanonicalIntegration(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const key = raw.trim();

  // 1) Exact-case hit in integrationIcons (e.g. 'HubSpot', 'Notion').
  if (integrationIcons[key]) return key;

  // 2) Engineering-slug providers (anthropic, openai, google, …).
  const slug = key.toLowerCase();
  if (PROVIDER_TO_INTEGRATION[slug] && integrationIcons[PROVIDER_TO_INTEGRATION[slug]]) {
    return PROVIDER_TO_INTEGRATION[slug];
  }

  // 3) Fall back to the shared `normalizeNodeSource` lookup (handles 'slack',
  //    'notion', HubSpot object-types, etc).
  const normalised = normalizeNodeSource(key);
  if (normalised && integrationIcons[normalised]) return normalised;

  return null;
}

export function getAgentApps(agent: StarLibraryAgent): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const push = (candidate: unknown) => {
    const canonical = resolveCanonicalIntegration(candidate);
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical);
      result.push(canonical);
    }
  };

  // Declared scope + delivery channels first — preserves the previous order
  // for agents whose library row already covered everything.
  (agent.context_scope ?? []).forEach(push);
  (agent.delivery_channels ?? []).forEach(push);

  // Walk canvas nodes. Each node type stores the vendor in a slightly
  // different field; probe every known carrier so Think / Update / Delivery
  // / Semantic / Trigger / Asset nodes all contribute.
  const canvas = (agent as unknown as { canvas_data?: { nodes?: Array<{ data?: Record<string, unknown> }> } }).canvas_data;
  const nodes = canvas?.nodes ?? [];
  const FIELDS = ['iconKey', 'channel', 'provider', 'system', 'sourceName', 'source', 'platform', 'dataSource'] as const;
  for (const node of nodes) {
    const d = node?.data ?? {};
    for (const f of FIELDS) {
      if (f in d) push(d[f]);
    }
  }

  return result;
}
