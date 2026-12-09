// Feature-flagged AI assist layer.
//
// All "Generate with AI" / per-field sparkles call into this module. When the
// VITE_AI_ASSIST_LIVE flag is on (or a backend endpoint is reachable), real
// edge functions are hit. Otherwise the handler returns plausible mock data
// shaped to the artefact schema so the UI ships now.
//
// Mock copy is conspicuously placeholder ("Sample customer pain — connect
// HubSpot for real data") so it's never confused with real signal in
// screenshots or demos.

const LIVE = (() => {
  try {
    return import.meta.env?.VITE_AI_ASSIST_LIVE === 'true';
  } catch {
    return false;
  }
})();

export type AIGenerationMethod =
  | 'website'
  | 'document'
  | 'hubspot'
  | 'manual'
  | 'sample';

export interface ICPDraft {
  firmographics: {
    company_sizes: string[];
    revenue_ranges: string[];
    industries: string[];
    regions: string[];
    business_models: string[];
  };
  technographics: {
    tech_stack: string[];
    maturity_level: string;
    integration_requirements: string[];
  };
  psychographics: {
    pain_points: string[];
    goals: string[];
    decision_factors: string[];
  };
  buying_process: {
    stages: Array<{ name: string; description: string }>;
  };
  fitSignals: string[];
  exclusionCriteria: string[];
  confidence: number;
}

const MOCK_PREFIX = 'Sample';

export async function generateICPDraft(
  method: AIGenerationMethod,
  context: { url?: string; fileName?: string },
): Promise<ICPDraft> {
  if (LIVE) {
    // Real RPC call would go here. Throw so the consumer surfaces the missing
    // backend explicitly rather than silently returning mock.
    throw new Error('AI assist live mode not yet wired to a backend RPC.');
  }

  // Simulate latency so the UI's loading affordance gets exercised.
  await delay(900);

  const sourceLabel =
    method === 'website' ? `from ${context.url ?? 'your website'}` :
    method === 'document' ? `from ${context.fileName ?? 'uploaded doc'}` :
    method === 'hubspot' ? 'from HubSpot data' :
    method === 'sample' ? '(sample template)' :
    '(manual)';

  return {
    firmographics: {
      company_sizes: [`${MOCK_PREFIX}: 500-1000 employees`, `${MOCK_PREFIX}: 1000+ employees`],
      revenue_ranges: [`${MOCK_PREFIX}: $50M-$500M ARR`],
      industries: [`${MOCK_PREFIX}: B2B SaaS`, `${MOCK_PREFIX}: FinTech`],
      regions: ['North America', 'Europe'],
      business_models: [`${MOCK_PREFIX}: B2B SaaS`],
    },
    technographics: {
      tech_stack: [`${MOCK_PREFIX}: Salesforce`, `${MOCK_PREFIX}: HubSpot`],
      maturity_level: 'Advanced',
      integration_requirements: [`${MOCK_PREFIX}: API-first architecture`, `${MOCK_PREFIX}: SSO support`],
    },
    psychographics: {
      pain_points: [
        `${MOCK_PREFIX}: Manual GTM processes ${sourceLabel}`,
        `${MOCK_PREFIX}: Lack of pipeline visibility`,
      ],
      goals: [`${MOCK_PREFIX}: Increase efficiency`, `${MOCK_PREFIX}: Scale operations`],
      decision_factors: [`${MOCK_PREFIX}: ROI within 6 months`, `${MOCK_PREFIX}: Easy integration`],
    },
    buying_process: {
      stages: [
        { name: 'Awareness', description: 'Problem identification' },
        { name: 'Consideration', description: 'Solution research' },
        { name: 'Evaluation', description: 'Vendor comparison' },
        { name: 'Purchase', description: 'Final decision' },
      ],
    },
    fitSignals: [
      `${MOCK_PREFIX}: Recent series-B funding`,
      `${MOCK_PREFIX}: GTM team headcount > 20`,
    ],
    exclusionCriteria: [
      `${MOCK_PREFIX}: Pre-revenue startups`,
      `${MOCK_PREFIX}: Sub-50 employee teams`,
    ],
    confidence: 0.82,
  };
}

export interface FieldAssistRequest {
  artefact: 'persona' | 'value_proposition';
  field: string;
  contextSummary?: string;
  /** Style hint for "rewrite in different style" actions. */
  style?: 'concise' | 'punchy' | 'formal';
}

export async function generateFieldSuggestions(
  request: FieldAssistRequest,
): Promise<string[]> {
  if (LIVE) {
    throw new Error('AI assist live mode not yet wired to a backend RPC.');
  }
  await delay(650);
  return mockFieldSuggestions(request);
}

function mockFieldSuggestions({ artefact, field, style }: FieldAssistRequest): string[] {
  const styleNote = style ? ` (${style})` : '';
  const prefix = `${MOCK_PREFIX}${styleNote}`;
  if (artefact === 'persona') {
    switch (field) {
      case 'goals':
        return [
          `${prefix}: Hit pipeline targets every quarter`,
          `${prefix}: Reduce time-to-launch by 30%`,
        ];
      case 'pain_points':
        return [
          `${prefix}: Manual reporting eats half the week`,
          `${prefix}: Disconnected tools fragment buyer signals`,
        ];
      case 'responsibilities':
        return [
          `${prefix}: Own GTM motion across 3 markets`,
          `${prefix}: Report ROI to the exec team`,
        ];
      case 'preferred_channels':
        return [`${prefix}: LinkedIn`, `${prefix}: Industry Slack groups`];
      default:
        return [`${prefix}: Suggested ${field}`];
    }
  }
  // value_proposition
  switch (field) {
    case 'customer_pains':
      return [
        `${prefix}: Time wasted on manual GTM tasks`,
        `${prefix}: No clear view of buyer intent`,
      ];
    case 'customer_gains':
      return [
        `${prefix}: Predictable pipeline growth`,
        `${prefix}: Faster time-to-launch`,
      ];
    case 'pain_relievers':
      return [
        `${prefix}: Automate manual GTM workflows`,
        `${prefix}: Surface buyer-intent signals from connected apps`,
      ];
    case 'gain_creators':
      return [
        `${prefix}: 30% lift in win-rate within ICP segments`,
        `${prefix}: Cross-team alignment on a single GTM source of truth`,
      ];
    case 'product_features':
      return [
        `${prefix}: Agent runtime over connected tools`,
        `${prefix}: Live competitive battlecards`,
      ];
    case 'value_proposition_statement':
      return [
        `${prefix}: The AI-native GTM operating system for B2B teams`,
      ];
    default:
      return [`${prefix}: Suggested ${field}`];
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export const aiAssistIsLive = LIVE;
