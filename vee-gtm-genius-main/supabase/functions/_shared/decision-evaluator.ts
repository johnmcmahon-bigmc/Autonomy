export interface DecisionFact {
  key: string;
  value: unknown;
  confidence: number;
  source: 'resident' | 'connector' | 'attachment' | 'derived';
}

export interface EvidenceRequirement {
  key: string;
  label: string;
  priority: number;
  blocking: boolean;
  residentAskable?: boolean;
  requiredWhen?: { fact: string; equals?: unknown; oneOf?: unknown[] };
}

export interface DecisionRule {
  id: string;
  decision: string;
  when: Array<{ fact: string; operator: 'equals' | 'not_equals' | 'exists' | 'in'; value?: unknown }>;
  result: unknown;
  sourceRefs: string[];
}

export interface ExecutableDecisionModel {
  facts: EvidenceRequirement[];
  rules: DecisionRule[];
}

function conditionMatches(condition: DecisionRule['when'][number], facts: Map<string, DecisionFact>): boolean {
  const fact = facts.get(condition.fact);
  if (condition.operator === 'exists') return fact !== undefined && fact.value !== null && fact.value !== '';
  if (!fact) return false;
  if (condition.operator === 'equals') return fact.value === condition.value;
  if (condition.operator === 'not_equals') return fact.value !== condition.value;
  if (condition.operator === 'in') return Array.isArray(condition.value) && condition.value.includes(fact.value);
  return false;
}

function requirementApplies(requirement: EvidenceRequirement, facts: Map<string, DecisionFact>): boolean {
  if (!requirement.requiredWhen) return true;
  const controlling = facts.get(requirement.requiredWhen.fact);
  if (!controlling) return false;
  if (requirement.requiredWhen.oneOf) return requirement.requiredWhen.oneOf.includes(controlling.value);
  return controlling.value === requirement.requiredWhen.equals;
}

export function evaluateDecisionModel(
  model: ExecutableDecisionModel,
  suppliedFacts: DecisionFact[],
  confidenceThreshold = 0.9,
) {
  const facts = new Map(suppliedFacts.map((fact) => [fact.key, fact]));
  const decisions: Record<string, { result: unknown; ruleId: string; sourceRefs: string[] }> = {};

  for (const rule of model.rules) {
    if (rule.when.every((condition) => conditionMatches(condition, facts))) {
      decisions[rule.decision] = { result: rule.result, ruleId: rule.id, sourceRefs: rule.sourceRefs };
    }
  }

  const missingEvidence = model.facts
    .filter((requirement) => requirementApplies(requirement, facts))
    .filter((requirement) => {
      const fact = facts.get(requirement.key);
      return !fact || fact.confidence < confidenceThreshold || fact.value === null || fact.value === '';
    })
    .sort((a, b) => b.priority - a.priority);

  const blockingEvidence = missingEvidence.filter((requirement) => requirement.blocking);
  const nextRequirement = missingEvidence.find((requirement) => requirement.residentAskable !== false) ?? null;

  return {
    decisions,
    missingEvidence,
    blockingEvidence,
    nextRequirement,
    ready: blockingEvidence.length === 0,
  };
}
