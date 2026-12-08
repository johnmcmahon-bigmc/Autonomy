// Governed decision areas, enforced at run time.
//
// The designer sets an authority per decision area in the Outcome Agent modal.
// Those settings previously travelled as far as `control_snapshot` and stopped
// there — recorded, never consulted. This module is what makes them binding: no
// action reaches an adapter without passing through `evaluateAction`, and the
// decision it returns is persisted on the action row.

import { isObject, type Json } from './agentObservation.ts';

export type Authority = 'inspect' | 'propose' | 'perform' | 'approval_required' | 'prohibited';

export const AUTHORITY_ORDER: Authority[] = ['prohibited', 'inspect', 'propose', 'approval_required', 'perform'];

export type DecisionAreaId =
  | 'upstream_context'
  | 'external_writes'
  | 'resident_communications'
  | 'case_closure'
  | 'compensation_decision';

export const DECISION_AREA_IDS: DecisionAreaId[] = [
  'upstream_context',
  'external_writes',
  'resident_communications',
  'case_closure',
  'compensation_decision',
];

/** Fallbacks used when a contract predates a decision area. Deny by default. */
const DEFAULT_POLICY: Record<DecisionAreaId, Authority> = {
  upstream_context: 'inspect',
  external_writes: 'prohibited',
  resident_communications: 'prohibited',
  case_closure: 'prohibited',
  compensation_decision: 'approval_required',
};

/** Read the designer's policy out of the published contract's controls. */
export function decisionPolicy(controls: unknown): Record<DecisionAreaId, Authority> {
  const policy = { ...DEFAULT_POLICY };
  if (!Array.isArray(controls)) return policy;
  for (const control of controls) {
    if (!isObject(control)) continue;
    const id = String(control.controlId ?? '');
    if (!id.startsWith('decision.')) continue;
    const area = id.slice('decision.'.length) as DecisionAreaId;
    const effect = String(control.effect ?? '');
    if (DECISION_AREA_IDS.includes(area) && AUTHORITY_ORDER.includes(effect as Authority)) {
      policy[area] = effect as Authority;
    }
  }
  return policy;
}

export interface ProposedAction {
  kind: 'capability_call' | 'deliverable';
  /** Capability effect, when the action is a capability call. */
  effect?: string;
  /** Decision areas the action touches. */
  areas: DecisionAreaId[];
  /** Authority the contract grants for this specific capability. */
  grantedAuthority?: Authority;
  label: string;
}

export interface ControlDecision extends Json {
  controlId: string;
  area: DecisionAreaId;
  policy: Authority;
  outcome: 'allowed' | 'allowed_pending_approval' | 'blocked';
  reason: string;
}

export interface PermissionDecision extends Json {
  outcome: 'allowed' | 'requires_approval' | 'blocked';
  reason: string;
  evaluatedAreas: DecisionAreaId[];
  grantedAuthority: Authority | null;
}

export interface Evaluation {
  permission: PermissionDecision;
  controls: ControlDecision[];
}

/**
 * Decide whether a proposed action may proceed. Blocking wins over approval,
 * approval wins over allow, and an action touching no declared area is allowed
 * only because the capability allow-list already gated it.
 */
export function evaluateAction(action: ProposedAction, policy: Record<DecisionAreaId, Authority>): Evaluation {
  const controls: ControlDecision[] = [];
  let blocked: ControlDecision | null = null;
  let approval: ControlDecision | null = null;

  for (const area of action.areas) {
    const effect = policy[area];
    let outcome: ControlDecision['outcome'] = 'allowed';
    let reason = `${area} permits ${effect}.`;

    if (effect === 'prohibited') {
      outcome = 'blocked';
      reason = `${area} is prohibited for this agent.`;
    } else if (effect === 'approval_required') {
      outcome = 'allowed_pending_approval';
      reason = `${area} requires a person to approve before this takes effect.`;
    } else if (action.kind === 'capability_call' && effect === 'inspect' && action.effect && action.effect !== 'read') {
      outcome = 'blocked';
      reason = `${area} allows inspection only, and this capability has a ${action.effect} effect.`;
    }

    const decision: ControlDecision = { controlId: `decision.${area}`, area, policy: effect, outcome, reason };
    controls.push(decision);
    if (outcome === 'blocked' && !blocked) blocked = decision;
    if (outcome === 'allowed_pending_approval' && !approval) approval = decision;
  }

  // A write-effect capability can never proceed in this phase, whatever the
  // decision areas say — the contract also forces maxWrites to zero.
  if (action.kind === 'capability_call' && action.effect && !['read', 'transform'].includes(action.effect)) {
    const decision: ControlDecision = {
      controlId: 'effect.write_ceiling',
      area: 'external_writes',
      policy: policy.external_writes,
      outcome: 'blocked',
      reason: `A ${action.effect} capability cannot be executed by an agent in the read-only phase.`,
    };
    controls.push(decision);
    blocked = blocked ?? decision;
  }

  if (blocked) {
    return {
      permission: {
        outcome: 'blocked',
        reason: blocked.reason,
        evaluatedAreas: action.areas,
        grantedAuthority: action.grantedAuthority ?? null,
      },
      controls,
    };
  }
  if (approval || action.grantedAuthority === 'approval_required') {
    return {
      permission: {
        outcome: 'requires_approval',
        reason: approval?.reason ?? 'The contract grants this capability only with human approval.',
        evaluatedAreas: action.areas,
        grantedAuthority: action.grantedAuthority ?? null,
      },
      controls,
    };
  }
  return {
    permission: {
      outcome: 'allowed',
      reason: 'All evaluated decision areas permit this action.',
      evaluatedAreas: action.areas,
      grantedAuthority: action.grantedAuthority ?? null,
    },
    controls,
  };
}

/** Decision areas a capability call touches, from its effect and provenance. */
export function areasForCapability(effect: string): DecisionAreaId[] {
  if (effect === 'read' || effect === 'transform') return ['upstream_context'];
  if (effect === 'communicate') return ['resident_communications'];
  if (effect === 'financial') return ['compensation_decision'];
  return ['external_writes'];
}

/** Decision areas a declared deliverable touches. */
export function areasForDeliverable(deliverable: unknown): DecisionAreaId[] {
  if (!isObject(deliverable)) return [];
  const declared = Array.isArray(deliverable.decisionAreas)
    ? deliverable.decisionAreas.filter((item): item is DecisionAreaId =>
        typeof item === 'string' && DECISION_AREA_IDS.includes(item as DecisionAreaId))
    : [];
  if (declared.length) return declared;
  // Fall back to what the artefact plainly is. A drafted resident reply is a
  // resident communication even when nobody remembered to declare it.
  const format = String(deliverable.format ?? '');
  if (deliverable.residentFacing === true) return ['resident_communications'];
  if (format === 'determination') return ['case_closure'];
  return [];
}
