/** Pill/segment data model for the THINK node instruction editor */

export type TextSegment = {
  type: 'text';
  value: string;
};

export type PillSegment = {
  type: 'pill';
  variableId: string;       // e.g. "hubspot.deal.value"
  label: string;            // human-readable: "Deal Value"
  sourceGroup: string;      // "HubSpot", "Flow", "Trigger", etc.
  sourceIconKey: string | null; // key for getNodeLogo, null for flow/trigger vars
  resolvedPath: string;     // full token: "{{hubspot.deal.value}}"
  sampleValue?: string;     // e.g. "$52,000" shown in tooltip
};

export type Segment = TextSegment | PillSegment;

export interface ThinkNodeData {
  label: string;
  provider: 'openai' | 'google' | 'anthropic';
  model: string;
  systemBrief: string;
  systemBriefSegments?: Segment[];
  instructionSegments: Segment[];
  creativity: number; // 0.0 – 1.0
}

export interface ModelOption {
  id: string;
  friendlyLabel: 'Fast' | 'Balanced' | 'Smart';
  displayName: string;
  tier: 'fast' | 'balanced' | 'smart';
}

/**
 * Last-known-good text model catalogue.
 *
 * All providers are refreshed at runtime by useAvailableModels(): OpenAI and
 * Google from the Lovable AI gateway, and Anthropic from its direct model
 * catalogue. These values keep the editor usable if either catalogue is
 * temporarily unavailable.
 */
export const PROVIDER_MODELS: Record<string, ModelOption[]> = {
  openai: [
    { id: 'gpt-5.6-luna',  friendlyLabel: 'Fast',     displayName: 'GPT-5.6 Luna',  tier: 'fast'     },
    { id: 'gpt-5.6-terra', friendlyLabel: 'Balanced', displayName: 'GPT-5.6 Terra', tier: 'balanced' },
    { id: 'gpt-5.6-sol',   friendlyLabel: 'Smart',    displayName: 'GPT-5.6 Sol',   tier: 'smart'    },
  ],
  google: [
    { id: 'gemini-3.1-flash-lite',  friendlyLabel: 'Fast',     displayName: 'Gemini 3.1 Flash Lite',   tier: 'fast'     },
    { id: 'gemini-3.6-flash',       friendlyLabel: 'Balanced', displayName: 'Gemini 3.6 Flash',        tier: 'balanced' },
    { id: 'gemini-3.1-pro-preview', friendlyLabel: 'Smart',    displayName: 'Gemini 3.1 Pro Preview', tier: 'smart'    },
  ],
  anthropic: [
    { id: 'claude-haiku-4-5-20251001', friendlyLabel: 'Fast',     displayName: 'Claude Haiku 4.5', tier: 'fast'     },
    { id: 'claude-sonnet-4-6',         friendlyLabel: 'Balanced', displayName: 'Claude Sonnet 4.6', tier: 'balanced' },
    { id: 'claude-opus-4-7',           friendlyLabel: 'Smart',    displayName: 'Claude Opus 4.7',   tier: 'smart'    },
  ],
};

/** Map tool/iconKey values used in nodeLibrary to provider keys */
export const TOOL_TO_PROVIDER: Record<string, string> = {
  openai:    'openai',
  gemini:    'google',
  google:    'google',
  claude:    'anthropic',
  anthropic: 'anthropic',
};

/** Default model per provider */
export const DEFAULT_MODEL: Record<string, string> = {
  openai:    'gpt-5.6-terra',
  google:    'gemini-3.6-flash',
  anthropic: 'claude-sonnet-4-6',
};

/**
 * Infer the user-facing tier for persisted or newly discovered model IDs.
 * Explicit family names are checked before broad suffixes so GPT-5.6 Luna,
 * Terra and Sol migrate predictably.
 */
export function inferModelTier(model: string): ModelOption['tier'] {
  const id = model.toLowerCase();

  if (id.includes('luna') || id.includes('haiku') || id.includes('flash-lite') || id.includes('nano')) {
    return 'fast';
  }
  if (id.includes('sol') || id.includes('opus') || id.includes('-pro') || id.endsWith('pro-preview')) {
    return 'smart';
  }
  if (id.includes('terra') || id.includes('sonnet') || id.includes('flash') || id.includes('mini')) {
    return 'balanced';
  }
  if (/gpt-5(?:\.|$)/.test(id)) return 'smart';
  return 'balanced';
}

/** Convert a Segment[] to a flat string with {{token}} for backend consumption */
export function serializeSegments(segments: Segment[]): string {
  return segments.map(s => s.type === 'text' ? s.value : s.resolvedPath).join('');
}
