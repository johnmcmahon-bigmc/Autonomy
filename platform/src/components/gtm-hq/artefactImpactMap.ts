import type { ArtefactKey, ArtefactStatus } from '@/hooks/useGTMStrategyHealth';

// Static mapping from artefact → strategic impact + which agents it unlocks or
// blocks. Until per-agent dependency data lands (see PRD §6.3 Agent Dependency
// model), this provides realistic numbers for the Readiness Map and the
// Agent Dependency strip without hard-coding values in components.

export type Impact = 'High' | 'Medium' | 'Low';

export interface ArtefactImpact {
  /** Strategic importance of the artefact. */
  impact: Impact;
  /** Total agents that consume this artefact as required context. */
  totalAgents: number;
  /** Estimated revenue impact (in $) of completing this artefact. */
  revenueImpact: number;
  /** Names of the top 3 agents that depend on this artefact. */
  topAgents: string[];
}

export const ARTEFACT_IMPACT: Record<ArtefactKey, ArtefactImpact> = {
  icp: {
    impact: 'High',
    totalAgents: 11,
    revenueImpact: 1_800_000,
    topAgents: ['AI SDR', 'Account Scoring', 'Sales Briefing'],
  },
  personas: {
    impact: 'High',
    totalAgents: 10,
    revenueImpact: 1_200_000,
    topAgents: ['AI SDR', 'Content Personalizer', 'Sales Briefing'],
  },
  positioning: {
    impact: 'High',
    totalAgents: 9,
    revenueImpact: 1_400_000,
    topAgents: ['Launch Agent', 'Content Personalizer', 'Campaign Orchestrator'],
  },
  value_proposition: {
    impact: 'High',
    totalAgents: 12,
    revenueImpact: 1_600_000,
    topAgents: ['AI SDR', 'Launch Agent', 'Deal Room Assistant'],
  },
  messaging: {
    impact: 'Medium',
    totalAgents: 11,
    revenueImpact: 900_000,
    topAgents: ['AI SDR', 'Campaign Orchestrator', 'Content Personalizer'],
  },
  battlecards: {
    impact: 'Medium',
    totalAgents: 11,
    revenueImpact: 700_000,
    topAgents: ['Sales Briefing', 'Competitor Watch', 'Deal Room Assistant'],
  },
  launch_plans: {
    impact: 'High',
    totalAgents: 6,
    revenueImpact: 1_200_000,
    topAgents: ['Launch Agent', 'Campaign Orchestrator', 'Content Personalizer'],
  },
};

/**
 * Given an artefact's status, compute how many of its dependent agents are
 * blocked vs. unlocked. Healthy artefacts unlock all their dependent agents;
 * stale / needs_review unlock most but block a few; missing blocks all.
 */
export function computeAgentSplit(
  key: ArtefactKey,
  status: ArtefactStatus,
): { unlocked: number; blocked: number } {
  const total = ARTEFACT_IMPACT[key].totalAgents;
  switch (status) {
    case 'healthy':
      return { unlocked: total, blocked: 0 };
    case 'needs_review':
      return { unlocked: Math.max(0, total - 3), blocked: 3 };
    case 'stale':
      return { unlocked: Math.max(0, total - 5), blocked: 5 };
    case 'missing':
      return { unlocked: 0, blocked: total };
    default:
      return { unlocked: 0, blocked: total };
  }
}

export function formatRevenueImpact(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    return `$${Math.round(amount / 1_000)}K`;
  }
  return `$${amount}`;
}
