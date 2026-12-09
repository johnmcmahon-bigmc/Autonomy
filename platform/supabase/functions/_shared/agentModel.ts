// Model selection and billing for the Outcome Agent runtime.
//
// Kept in step with star-executor's MODEL_COSTS / creditsForTier so an agent
// step is billed on the same basis as a Think node step. The agent previously
// made a model call per planning step and recorded nothing, so every run showed
// "Credits 0 · Cost $0.0000" while genuinely spending money.

import { thinkTierForModel } from './think-provider-routing.ts';

export type ModelProfile = 'fast' | 'balanced' | 'smart';

const PROFILE_MODEL: Record<ModelProfile, string> = {
  fast: 'openai/gpt-5-mini',
  balanced: 'openai/gpt-5.6-terra',
  smart: 'openai/gpt-5.6-sol',
};

const MODEL_RATES: Record<string, { input: number; output: number }> = {
  'openai/gpt-5': { input: 5.0, output: 20.0 },
  'openai/gpt-5-mini': { input: 0.4, output: 1.6 },
  'openai/gpt-5-nano': { input: 0.1, output: 0.4 },
  'openai/gpt-5.2': { input: 8.0, output: 30.0 },
  'openai/gpt-5.6-luna': { input: 0.2, output: 1.2 },
  'openai/gpt-5.6-terra': { input: 2.0, output: 12.0 },
  'openai/gpt-5.6-sol': { input: 5.0, output: 30.0 },
  'google/gemini-2.5-flash': { input: 0.3, output: 2.5 },
  'google/gemini-2.5-pro': { input: 1.25, output: 10.0 },
};

export function modelForProfile(profile: string | undefined): string {
  const key = (profile ?? 'balanced') as ModelProfile;
  return PROFILE_MODEL[key] ?? PROFILE_MODEL.balanced;
}

export function costUsd(model: string, promptTokens: number, completionTokens: number): number {
  const rates = MODEL_RATES[model] ?? { input: 5.0, output: 15.0 };
  return (promptTokens * rates.input + completionTokens * rates.output) / 1_000_000;
}

export function creditsForModel(model: string): number {
  const tier = thinkTierForModel(model);
  if (tier === 'fast') return 2;
  if (tier === 'balanced') return 10;
  return 40;
}

export interface ModelUsage {
  promptTokens: number;
  completionTokens: number;
  credits: number;
  costUsd: number;
  model: string;
  latencyMs: number;
}

export interface ModelCallResult {
  content: string | null;
  usage: ModelUsage;
  error?: string;
}

/**
 * One model call, always returning usage even on failure so a failed planning
 * step still shows up in the run's cost. Never throws.
 */
export async function callModel(input: {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  maxTokens?: number;
}): Promise<ModelCallResult> {
  const started = Date.now();
  const empty = (error?: string): ModelCallResult => ({
    content: null,
    error,
    usage: {
      promptTokens: 0,
      completionTokens: 0,
      credits: 0,
      costUsd: 0,
      model: input.model,
      latencyMs: Date.now() - started,
    },
  });

  let response: Response;
  try {
    response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${input.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: input.model,
        max_completion_tokens: input.maxTokens ?? 2_000,
        messages: [
          { role: 'system', content: input.system },
          { role: 'user', content: input.user },
        ],
      }),
    });
  } catch (cause) {
    return empty(cause instanceof Error ? cause.message : String(cause));
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    return empty(`Model gateway returned ${response.status}. ${detail.slice(0, 300)}`);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await response.json();
  } catch (cause) {
    return empty(cause instanceof Error ? cause.message : 'Model response was not JSON.');
  }

  const usageBlock = (payload.usage ?? {}) as Record<string, unknown>;
  const promptTokens = Number(usageBlock.prompt_tokens ?? 0) || 0;
  const completionTokens = Number(usageBlock.completion_tokens ?? 0) || 0;
  const choices = payload.choices as Array<Record<string, unknown>> | undefined;
  const message = choices?.[0]?.message as Record<string, unknown> | undefined;
  const content = typeof message?.content === 'string' ? message.content : null;

  return {
    content,
    usage: {
      promptTokens,
      completionTokens,
      credits: creditsForModel(input.model),
      costUsd: costUsd(input.model, promptTokens, completionTokens),
      model: input.model,
      latencyMs: Date.now() - started,
    },
  };
}

export function stripFence(value: string): string {
  return value.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
}
