/**
 * Workspace-level Intelligence Settings
 *
 * Stores the default AI provider and model tier for THINK nodes.
 * Persisted in localStorage so it survives page reloads without
 * requiring a DB migration.
 *
 * Key: vee_intelligence_settings
 */

import { useState, useCallback } from 'react';
import { PROVIDER_MODELS, DEFAULT_MODEL } from '@/types/thinkNode';

// ── Types ─────────────────────────────────────────────────────────────────────

export type DefaultProvider = 'anthropic' | 'openai' | 'google';
export type DefaultTier = 'fast' | 'balanced' | 'smart';

export interface IntelligenceSettings {
  defaultProvider: DefaultProvider;
  defaultTier: DefaultTier;
  intentBasedSelection: boolean;
}

// ── Defaults ──────────────────────────────────────────────────────────────────

export const INTELLIGENCE_DEFAULTS: IntelligenceSettings = {
  defaultProvider: 'openai',
  defaultTier: 'balanced',
  intentBasedSelection: true,
};

const LS_KEY = 'vee_intelligence_settings';

// ── Intent keyword → tier mapping ─────────────────────────────────────────────

export const INTENT_RULES: Array<{ keywords: string[]; tier: DefaultTier; example: string }> = [
  {
    tier: 'fast',
    keywords: ['summarise', 'extract', 'format', 'parse', 'clean', 'convert', 'list'],
    example: '"Extract the deal value from this text"',
  },
  {
    tier: 'balanced',
    keywords: ['reason', 'evaluate', 'compare', 'draft', 'write', 'analyse', 'assess', 'generate'],
    example: '"Generate a competitive battle card"',
  },
  {
    tier: 'smart',
    keywords: ['strategise', 'strategy', 'launch plan', 'positioning', 'roadmap', 'vision', 'persona'],
    example: '"Write a full GTM launch plan for…"',
  },
];

// ── Load / save ───────────────────────────────────────────────────────────────

function loadSettings(): IntelligenceSettings {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { ...INTELLIGENCE_DEFAULTS };
    const parsed = { ...INTELLIGENCE_DEFAULTS, ...JSON.parse(raw) };
    // Anthropic is now a first-class provider again (the Lovable AI gateway
    // started serving Claude in 04/2026) — no migration needed.
    return parsed;
  } catch {
    return { ...INTELLIGENCE_DEFAULTS };
  }
}

function persistSettings(s: IntelligenceSettings) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* silent */ }
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useIntelligenceSettings() {
  const [settings, setSettings] = useState<IntelligenceSettings>(loadSettings);

  const patch = useCallback(<K extends keyof IntelligenceSettings>(
    key: K,
    value: IntelligenceSettings[K],
  ) => {
    setSettings(prev => {
      const next = { ...prev, [key]: value };
      persistSettings(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setSettings({ ...INTELLIGENCE_DEFAULTS });
    persistSettings({ ...INTELLIGENCE_DEFAULTS });
  }, []);

  /**
   * Returns the concrete model ID that a new THINK node should inherit.
   * Respects the defaultProvider + defaultTier combination.
   */
  const getDefaultModel = useCallback((): string => {
    const models = PROVIDER_MODELS[settings.defaultProvider];
    if (!models) return DEFAULT_MODEL[settings.defaultProvider] ?? 'gpt-5-mini';
    const tier = models.find(m => m.tier === settings.defaultTier);
    return tier?.id ?? DEFAULT_MODEL[settings.defaultProvider] ?? models[1]?.id ?? models[0]?.id;
  }, [settings.defaultProvider, settings.defaultTier]);

  /**
   * Check whether a given provider+model combo matches the workspace defaults.
   */
  const isDefaultConfig = useCallback((provider: string, model: string): boolean => {
    return provider === settings.defaultProvider && model === getDefaultModel();
  }, [settings.defaultProvider, getDefaultModel]);

  /**
   * Intent-based tier detection from a prompt string.
   * Returns null if intentBasedSelection is disabled or no keyword matches.
   */
  const detectTierFromPrompt = useCallback((prompt: string): DefaultTier | null => {
    if (!settings.intentBasedSelection) return null;
    const lower = prompt.toLowerCase();
    for (const rule of INTENT_RULES) {
      if (rule.keywords.some(kw => lower.includes(kw))) return rule.tier;
    }
    return null;
  }, [settings.intentBasedSelection]);

  return {
    settings,
    patch,
    reset,
    getDefaultModel,
    isDefaultConfig,
    detectTierFromPrompt,
  };
}
