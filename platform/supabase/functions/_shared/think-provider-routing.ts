export type ThinkProvider = 'openai' | 'google' | 'anthropic';
export type ThinkExecutionRoute = 'lovable_gateway' | 'direct_anthropic';

export interface ResolvedThinkRoute {
  provider: ThinkProvider;
  model: string;
  route: ThinkExecutionRoute;
}

export const THINK_PROVIDER_DEFAULTS: Record<ThinkProvider, string> = {
  openai: 'gpt-5.6-terra',
  google: 'gemini-3.6-flash',
  anthropic: 'claude-sonnet-4-6',
};

export function normaliseThinkProvider(rawProvider?: string | null, rawTool?: string | null): ThinkProvider {
  const value = (rawProvider || rawTool || 'openai').toLowerCase();
  if (value === 'anthropic' || value === 'claude') return 'anthropic';
  if (value === 'google' || value === 'gemini') return 'google';
  return 'openai';
}

export function resolveThinkRoute(
  rawProvider?: string | null,
  rawModel?: string | null,
  rawTool?: string | null,
): ResolvedThinkRoute {
  const provider = normaliseThinkProvider(rawProvider, rawTool);
  const model = (rawModel || THINK_PROVIDER_DEFAULTS[provider]).replace(/^(openai|google|anthropic)\//, '');

  if (provider === 'anthropic') {
    return { provider, model, route: 'direct_anthropic' };
  }

  return { provider, model: `${provider}/${model}`, route: 'lovable_gateway' };
}

export function thinkTierForModel(model: string): 'fast' | 'balanced' | 'smart' {
  const id = model.toLowerCase();
  if (id.includes('luna') || id.includes('haiku') || id.includes('flash-lite') || id.includes('nano')) return 'fast';
  if (id.includes('sol') || id.includes('opus') || id.includes('-pro') || id.endsWith('pro-preview')) return 'smart';
  if (id.includes('terra') || id.includes('sonnet') || id.includes('flash') || id.includes('mini')) return 'balanced';
  if (/gpt-5(?:\.|$)/.test(id)) return 'smart';
  return 'balanced';
}
