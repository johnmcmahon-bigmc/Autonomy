export type AssuranceLevel = 'anonymous' | 'property_match' | 'account_step_up' | 'strong_identity';

const RANK: Record<AssuranceLevel, number> = {
  anonymous: 0,
  property_match: 1,
  account_step_up: 2,
  strong_identity: 3,
};

export interface AssuranceSnapshot {
  level: AssuranceLevel;
  scopes: string[];
  verifiedAt?: string;
  expiresAt?: string;
}

export function assuranceSatisfies(
  current: AssuranceSnapshot,
  requiredLevel: AssuranceLevel,
  requiredScopes: string[] = [],
  now = new Date(),
): boolean {
  if (RANK[current.level] < RANK[requiredLevel]) return false;
  if (current.expiresAt && new Date(current.expiresAt) <= now) return false;
  return requiredScopes.every((scope) => current.scopes.includes(scope));
}

export function requiredAssuranceAction(
  current: AssuranceSnapshot,
  requiredLevel: AssuranceLevel,
  requiredScopes: string[],
  policyKey: string,
) {
  if (assuranceSatisfies(current, requiredLevel, requiredScopes)) return null;
  return {
    id: `assurance:${policyKey}`,
    type: 'identity_check' as const,
    label: requiredLevel === 'property_match' ? 'Confirm your address' : 'Confirm it is you',
    method: policyKey,
    fields: [],
    required: true,
  };
}

export function mergeAssurance(
  current: AssuranceSnapshot,
  granted: AssuranceSnapshot,
): AssuranceSnapshot {
  return {
    level: RANK[granted.level] >= RANK[current.level] ? granted.level : current.level,
    scopes: [...new Set([...current.scopes, ...granted.scopes])],
    verifiedAt: granted.verifiedAt ?? current.verifiedAt,
    expiresAt: granted.expiresAt ?? current.expiresAt,
  };
}
