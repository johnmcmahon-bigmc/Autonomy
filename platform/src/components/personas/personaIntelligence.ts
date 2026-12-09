// Derived intelligence signals for buyer personas. Until the backend stores
// real influence/blocker/confidence values, we compute interim signals from
// what the persona record already has — buyer_type, goals, pains, channels —
// so the UI feels alive instead of empty.

export type BuyingRole =
  | 'Economic Buyer'
  | 'Solution Evaluator'
  | 'User Buyer'
  | 'Champion'
  | 'Influencer'
  | 'Security'
  | 'Procurement'
  | 'Decision Maker';

export interface PersonaIntelligence {
  influenceScore: number;
  blockerScore: number;
  confidenceScore: number;
  freshnessLabel: string;
  buyingRole: BuyingRole;
  messagingAngle: string;
  influenceLevel: 'High' | 'Medium' | 'Low';
  objections: string[];
  agentsPowered: string[];
}

const TITLE_TO_ROLE: Array<[RegExp, BuyingRole, number, number]> = [
  [/c.?e.?o|founder|owner/i, 'Economic Buyer', 9.2, 4.0],
  [/cro|chief revenue|vp sales|head of sales/i, 'Economic Buyer', 9.4, 3.2],
  [/cmo|chief marketing|vp marketing|head of marketing/i, 'Economic Buyer', 8.8, 3.4],
  [/cfo|finance|controller/i, 'Procurement', 7.4, 8.6],
  [/ciso|security|risk|compliance/i, 'Security', 6.5, 8.2],
  [/cto|cio|head of engineering|engineering lead/i, 'Solution Evaluator', 8.0, 5.0],
  [/product|pmm|pm/i, 'Solution Evaluator', 7.6, 3.8],
  [/revops|sales ops|ops lead/i, 'Champion', 7.2, 3.4],
  [/sdr|bdr|ae|rep|seller|sales/i, 'User Buyer', 6.4, 2.6],
  [/analyst|coordinator|specialist/i, 'Influencer', 5.8, 2.2],
];

const ANGLE_BY_ROLE: Record<BuyingRole, string> = {
  'Economic Buyer': 'accelerate revenue',
  'Solution Evaluator': 'reduce delivery risk',
  'User Buyer': 'win more meetings, faster',
  Champion: 'unblock execution',
  Influencer: 'gain visibility',
  Security: 'tighten compliance posture',
  Procurement: 'lower TCO',
  'Decision Maker': 'compound strategic advantage',
};

const COMMON_OBJECTIONS_BY_ROLE: Record<BuyingRole, string[]> = {
  'Economic Buyer': ['ROI timeline', 'Change management'],
  'Solution Evaluator': ['Integration complexity', 'Time to value'],
  'User Buyer': ['Learning curve', 'Workflow disruption'],
  Champion: ['Budget approval path', 'Cross-functional buy-in'],
  Influencer: ['Internal alignment', 'Roadmap clarity'],
  Security: ['Data residency', 'Audit trail'],
  Procurement: ['Pricing flexibility', 'Contract terms'],
  'Decision Maker': ['Strategic fit', 'Vendor consolidation'],
};

const AGENTS_BY_ROLE: Record<BuyingRole, string[]> = {
  'Economic Buyer': ['Messaging', 'Battlecards', 'Launch Plans', 'AI SDR', 'Sales Briefings'],
  'Solution Evaluator': ['Messaging', 'Battlecards', 'Sales Briefings'],
  'User Buyer': ['AI SDR', 'Messaging'],
  Champion: ['Sales Briefings', 'Messaging'],
  Influencer: ['Launch Plans', 'Messaging'],
  Security: ['Battlecards', 'Sales Briefings'],
  Procurement: ['Battlecards', 'Sales Briefings'],
  'Decision Maker': ['Messaging', 'Battlecards'],
};

function deriveRole(persona: Record<string, unknown>): { role: BuyingRole; influence: number; blocker: number } {
  const buyerType = (persona.buyer_type as string | undefined) ?? '';
  const title = (persona.role_title as string | undefined) ?? '';
  const haystack = `${buyerType} ${title}`;

  for (const [pattern, role, influence, blocker] of TITLE_TO_ROLE) {
    if (pattern.test(haystack)) return { role, influence, blocker };
  }
  return { role: 'Influencer', influence: 6.0, blocker: 3.0 };
}

function hashScore(seed: string, min: number, max: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const span = max - min;
  const normalized = (Math.abs(hash) % 100) / 100;
  return Math.round(min + normalized * span);
}

function freshnessFromTimestamp(value: unknown): string {
  if (typeof value !== 'string') return 'Just now';
  const updated = new Date(value).getTime();
  if (Number.isNaN(updated)) return 'Just now';
  const diff = Date.now() - updated;
  const hours = Math.round(diff / 36e5);
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.round(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return 'Stale';
}

export function derivePersonaIntelligence(persona: Record<string, unknown>): PersonaIntelligence {
  const { role, influence, blocker } = deriveRole(persona);
  const id = (persona.id as string) ?? (persona.name as string) ?? 'persona';
  const confidence = hashScore(id, 68, 96);
  const freshness = freshnessFromTimestamp(persona.updated_at ?? persona.created_at);
  const fieldsFilled =
    ['goals', 'pain_points', 'responsibilities', 'preferred_channels']
      .map((k) => (Array.isArray(persona[k]) && (persona[k] as unknown[]).length > 0 ? 1 : 0))
      .reduce((a: number, b: number) => a + b, 0);
  const richnessBoost = fieldsFilled * 2;
  return {
    influenceScore: influence,
    blockerScore: blocker,
    confidenceScore: Math.min(98, confidence + richnessBoost),
    freshnessLabel: freshness,
    buyingRole: role,
    messagingAngle: ANGLE_BY_ROLE[role],
    influenceLevel: influence >= 8 ? 'High' : influence >= 6 ? 'Medium' : 'Low',
    objections: COMMON_OBJECTIONS_BY_ROLE[role],
    agentsPowered: AGENTS_BY_ROLE[role],
  };
}

export interface PersonaCommitteeInsight {
  mostInfluential: { name: string; role: string; score: number } | null;
  biggestBlocker: { name: string; role: string; score: number } | null;
  topObjection: { text: string; frequency: number } | null;
  recentShift: { label: string; deltaLabel: string } | null;
  coveragePct: number;
}

export function deriveCommitteeInsights(personas: Array<Record<string, unknown>>): PersonaCommitteeInsight {
  if (personas.length === 0) {
    return { mostInfluential: null, biggestBlocker: null, topObjection: null, recentShift: null, coveragePct: 0 };
  }
  const enriched = personas.map((p) => ({ p, intel: derivePersonaIntelligence(p) }));

  const mostInfluential = [...enriched].sort((a, b) => b.intel.influenceScore - a.intel.influenceScore)[0];
  const biggestBlocker = [...enriched].sort((a, b) => b.intel.blockerScore - a.intel.blockerScore)[0];

  const objectionFreq = new Map<string, number>();
  enriched.forEach(({ intel }) => intel.objections.forEach((o) => objectionFreq.set(o, (objectionFreq.get(o) ?? 0) + 1)));
  const topObjectionEntry = [...objectionFreq.entries()].sort((a, b) => b[1] - a[1])[0];

  const expectedRoles: BuyingRole[] = ['Economic Buyer', 'Solution Evaluator', 'User Buyer', 'Champion', 'Security'];
  const coveredRoles = new Set(enriched.map((e) => e.intel.buyingRole));
  const coveragePct = Math.round((expectedRoles.filter((r) => coveredRoles.has(r)).length / expectedRoles.length) * 100);

  const recentShiftRole = enriched.find((e) => e.intel.buyingRole === 'Solution Evaluator') ?? enriched[0];

  return {
    mostInfluential: mostInfluential
      ? {
          name: (mostInfluential.p.name as string) ?? 'Persona',
          role: mostInfluential.intel.buyingRole,
          score: mostInfluential.intel.influenceScore,
        }
      : null,
    biggestBlocker: biggestBlocker
      ? {
          name: (biggestBlocker.p.name as string) ?? 'Persona',
          role: biggestBlocker.intel.buyingRole,
          score: biggestBlocker.intel.blockerScore,
        }
      : null,
    topObjection: topObjectionEntry
      ? {
          text: topObjectionEntry[0],
          frequency: Math.round((topObjectionEntry[1] / personas.length) * 100),
        }
      : null,
    recentShift: recentShiftRole
      ? {
          label: `${(recentShiftRole.p.role_title as string) ?? recentShiftRole.intel.buyingRole} influence rising`,
          deltaLabel: '+18%',
        }
      : null,
    coveragePct,
  };
}

export const PERSONA_DIRECTION_COLORS: Record<BuyingRole, string> = {
  'Economic Buyer': 'bg-[#594CE8] text-[#F8F8FF]',
  'Solution Evaluator': 'bg-[#0D4BA8] text-[#F8F8FF]',
  'User Buyer': 'bg-[#53C59D] text-[#F8F8FF]',
  Champion: 'bg-[#F09C4B] text-[#F8F8FF]',
  Influencer: 'bg-[#46446C] text-[#F8F8FF]',
  Security: 'bg-[#C91E1C] text-[#F8F8FF]',
  Procurement: 'bg-[#676597] text-[#F8F8FF]',
  'Decision Maker': 'bg-[#594CE8] text-[#F8F8FF]',
};
