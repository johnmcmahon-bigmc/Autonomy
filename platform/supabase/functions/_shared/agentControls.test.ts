import { describe, expect, it } from 'vitest';
import {
  areasForCapability,
  areasForDeliverable,
  decisionPolicy,
  evaluateAction,
  type Authority,
  type DecisionAreaId,
} from './agentControls.ts';

const policyFrom = (overrides: Partial<Record<DecisionAreaId, Authority>>) => ({
  upstream_context: 'inspect' as Authority,
  external_writes: 'prohibited' as Authority,
  resident_communications: 'propose' as Authority,
  case_closure: 'prohibited' as Authority,
  compensation_decision: 'approval_required' as Authority,
  ...overrides,
});

describe('decisionPolicy', () => {
  it('reads the designer settings out of the published contract controls', () => {
    const policy = decisionPolicy([
      { controlId: 'decision.resident_communications', version: '1', effect: 'approval_required' },
      { controlId: 'decision.upstream_context', version: '1', effect: 'inspect' },
      { controlId: 'policy.unrelated', version: '1', effect: 'prohibited' },
    ]);
    expect(policy.resident_communications).toBe('approval_required');
    expect(policy.upstream_context).toBe('inspect');
  });

  it('denies by default when a contract predates a decision area', () => {
    const policy = decisionPolicy([]);
    expect(policy.external_writes).toBe('prohibited');
    expect(policy.case_closure).toBe('prohibited');
  });

  it('ignores an effect that is not a recognised authority', () => {
    const policy = decisionPolicy([{ controlId: 'decision.external_writes', effect: 'yes_please' }]);
    expect(policy.external_writes).toBe('prohibited');
  });
});

describe('evaluateAction — capability calls', () => {
  it('allows an approved read of upstream context', () => {
    const result = evaluateAction(
      { kind: 'capability_call', effect: 'read', areas: ['upstream_context'], grantedAuthority: 'inspect', label: 'MRI Housing' },
      policyFrom({}),
    );
    expect(result.permission.outcome).toBe('allowed');
    expect(result.controls).toHaveLength(1);
  });

  it('blocks a read when the designer prohibited upstream context', () => {
    const result = evaluateAction(
      { kind: 'capability_call', effect: 'read', areas: ['upstream_context'], grantedAuthority: 'inspect', label: 'MRI Housing' },
      policyFrom({ upstream_context: 'prohibited' }),
    );
    expect(result.permission.outcome).toBe('blocked');
    expect(result.controls[0].outcome).toBe('blocked');
  });

  it('blocks any write-effect capability outright, whatever the policy says', () => {
    // The contract also forces maxWrites to zero; this is the second lock.
    const result = evaluateAction(
      { kind: 'capability_call', effect: 'write', areas: ['external_writes'], grantedAuthority: 'propose', label: 'Update MRI' },
      policyFrom({ external_writes: 'approval_required' }),
    );
    expect(result.permission.outcome).toBe('blocked');
    expect(result.controls.some((control) => control.controlId === 'effect.write_ceiling')).toBe(true);
  });

  it('requires approval when the contract grants only approval_required', () => {
    const result = evaluateAction(
      { kind: 'capability_call', effect: 'read', areas: ['upstream_context'], grantedAuthority: 'approval_required', label: 'Sensitive read' },
      policyFrom({}),
    );
    expect(result.permission.outcome).toBe('requires_approval');
  });

  it('blocks a non-read effect in an inspect-only area', () => {
    const result = evaluateAction(
      { kind: 'capability_call', effect: 'communicate', areas: ['upstream_context'], grantedAuthority: 'propose', label: 'Send' },
      policyFrom({ upstream_context: 'inspect' }),
    );
    expect(result.permission.outcome).toBe('blocked');
  });
});

describe('evaluateAction — deliverables', () => {
  it('lets the agent draft a resident-facing artefact when it may propose', () => {
    const result = evaluateAction(
      { kind: 'deliverable', areas: ['resident_communications'], label: 'Draft Stage 1 response' },
      policyFrom({ resident_communications: 'propose' }),
    );
    expect(result.permission.outcome).toBe('allowed');
  });

  it('marks the draft as needing approval when the area demands it', () => {
    const result = evaluateAction(
      { kind: 'deliverable', areas: ['resident_communications'], label: 'Draft Stage 1 response' },
      policyFrom({ resident_communications: 'approval_required' }),
    );
    expect(result.permission.outcome).toBe('requires_approval');
  });

  it('blocks the draft when resident communications are prohibited', () => {
    const result = evaluateAction(
      { kind: 'deliverable', areas: ['resident_communications'], label: 'Draft Stage 1 response' },
      policyFrom({ resident_communications: 'prohibited' }),
    );
    expect(result.permission.outcome).toBe('blocked');
    expect(result.permission.reason).toContain('prohibited');
  });

  it('allows an artefact that touches no governed area', () => {
    const result = evaluateAction({ kind: 'deliverable', areas: [], label: 'Timeline' }, policyFrom({}));
    expect(result.permission.outcome).toBe('allowed');
    expect(result.controls).toHaveLength(0);
  });

  it('blocking wins over approval when several areas apply', () => {
    const result = evaluateAction(
      { kind: 'deliverable', areas: ['compensation_decision', 'case_closure'], label: 'Redress offer' },
      policyFrom({ compensation_decision: 'approval_required', case_closure: 'prohibited' }),
    );
    expect(result.permission.outcome).toBe('blocked');
  });
});

describe('area mapping', () => {
  it('maps a capability effect to the area that governs it', () => {
    expect(areasForCapability('read')).toEqual(['upstream_context']);
    expect(areasForCapability('communicate')).toEqual(['resident_communications']);
    expect(areasForCapability('financial')).toEqual(['compensation_decision']);
    expect(areasForCapability('write')).toEqual(['external_writes']);
  });

  it('uses a deliverable declaration when present', () => {
    expect(areasForDeliverable({ decisionAreas: ['case_closure'], format: 'markdown' })).toEqual(['case_closure']);
  });

  it('falls back to what the artefact plainly is', () => {
    // A drafted resident reply is a resident communication even if nobody
    // remembered to declare it.
    expect(areasForDeliverable({ residentFacing: true, format: 'markdown' })).toEqual(['resident_communications']);
    expect(areasForDeliverable({ format: 'determination' })).toEqual(['case_closure']);
    expect(areasForDeliverable({ format: 'timeline' })).toEqual([]);
  });

  it('drops a declared area that is not a real decision area', () => {
    expect(areasForDeliverable({ decisionAreas: ['not_a_real_area'], format: 'timeline' })).toEqual([]);
  });
});
