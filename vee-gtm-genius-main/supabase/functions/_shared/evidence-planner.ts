import type { EvidenceRequirement } from './decision-evaluator.ts';

export type EvidencePlanAction =
  | { type: 'retrieve'; requirementKey: string; connectorKey: string; priority: number }
  | { type: 'ask'; requirementKey: string; label: string; priority: number }
  | { type: 'request_attachment'; requirementKey: string; label: string; priority: number }
  | { type: 'human_review'; requirementKey: string; label: string; priority: number };

export interface EvidencePlanningContext {
  connectorSources: Record<string, string[]>;
  attachmentKinds: string[];
}

/**
 * Deterministic action ordering. Retrieval is preferred to asking; blocking and
 * higher-priority requirements are handled first. The language model may phrase
 * an approved question but may not reorder legal/safety priorities.
 */
export function planEvidenceActions(
  missing: EvidenceRequirement[],
  context: EvidencePlanningContext,
): EvidencePlanAction[] {
  return missing
    .flatMap((requirement): EvidencePlanAction[] => {
      const connectors = context.connectorSources[requirement.key] ?? [];
      if (connectors.length > 0) {
        return connectors.map((connectorKey) => ({
          type: 'retrieve' as const,
          requirementKey: requirement.key,
          connectorKey,
          priority: requirement.priority,
        }));
      }

      if (context.attachmentKinds.includes(requirement.key)) {
        return [{
          type: 'request_attachment',
          requirementKey: requirement.key,
          label: requirement.label,
          priority: requirement.priority,
        }];
      }

      if (requirement.residentAskable !== false) {
        return [{
          type: 'ask',
          requirementKey: requirement.key,
          label: requirement.label,
          priority: requirement.priority,
        }];
      }

      return [{
        type: 'human_review',
        requirementKey: requirement.key,
        label: requirement.label,
        priority: requirement.priority,
      }];
    })
    .sort((a, b) => b.priority - a.priority);
}
