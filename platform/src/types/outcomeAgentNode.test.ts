import { describe, expect, it } from 'vitest';
import {
  DEFAULT_OUTCOME_AGENT_DECISION_POLICY,
  DEFAULT_OUTCOME_AGENT_DELIVERABLES,
  DEFAULT_OUTCOME_AGENT_NODE_DATA,
  outcomeAgentNodeSublabel,
  outcomeAgentPolicyConflicts,
  type OutcomeAgentNodeData,
} from './outcomeAgentNode';

const base = (overrides: Partial<OutcomeAgentNodeData> = {}): OutcomeAgentNodeData => ({
  ...DEFAULT_OUTCOME_AGENT_NODE_DATA,
  objective: 'Investigate the complaint and draft a Stage 1 response.',
  ...overrides,
});

describe('default configuration', () => {
  it('ships the complaint investigation artefacts', () => {
    expect(DEFAULT_OUTCOME_AGENT_DELIVERABLES.map((item) => item.key))
      .toEqual(['timeline', 'determination', 'stage_1_response']);
    expect(DEFAULT_OUTCOME_AGENT_DELIVERABLES.every((item) => item.required)).toBe(true);
  });

  it('lets the agent draft for a resident but never write to a system', () => {
    expect(DEFAULT_OUTCOME_AGENT_DECISION_POLICY.resident_communications).toBe('propose');
    expect(DEFAULT_OUTCOME_AGENT_DECISION_POLICY.external_writes).toBe('prohibited');
  });

  it('produces no policy conflict out of the box', () => {
    // The previous defaults prohibited resident communications while shipping a
    // required resident-facing artefact, so a fresh node could only escalate.
    expect(outcomeAgentPolicyConflicts(base())).toEqual([]);
  });
});

describe('outcomeAgentPolicyConflicts', () => {
  it('flags a required resident-facing artefact the policy forbids', () => {
    const conflicts = outcomeAgentPolicyConflicts(base({
      decisionPolicy: { ...DEFAULT_OUTCOME_AGENT_DECISION_POLICY, resident_communications: 'prohibited' },
    }));
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].deliverableKey).toBe('stage_1_response');
    expect(conflicts[0].area).toBe('resident_communications');
    expect(conflicts[0].message).toContain('escalate');
  });

  it('flags an explicitly declared area that is prohibited', () => {
    const conflicts = outcomeAgentPolicyConflicts(base({
      deliverables: [{
        key: 'redress', label: 'Redress offer', description: '', format: 'markdown',
        required: true, decisionAreas: ['compensation_decision'],
      }],
      decisionPolicy: { ...DEFAULT_OUTCOME_AGENT_DECISION_POLICY, compensation_decision: 'prohibited' },
    }));
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].area).toBe('compensation_decision');
  });

  it('does not flag an optional artefact as blocking the run', () => {
    const conflicts = outcomeAgentPolicyConflicts(base({
      deliverables: [{
        key: 'note', label: 'Courtesy note', description: '', format: 'markdown',
        required: false, residentFacing: true,
      }],
      decisionPolicy: { ...DEFAULT_OUTCOME_AGENT_DECISION_POLICY, resident_communications: 'prohibited' },
    }));
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].message).not.toContain('escalate');
  });

  it('ignores an unrecognised decision area on a deliverable', () => {
    const conflicts = outcomeAgentPolicyConflicts(base({
      deliverables: [{
        key: 'x', label: 'X', description: '', format: 'markdown',
        required: true, decisionAreas: ['made_up_area'],
      }],
    }));
    expect(conflicts).toEqual([]);
  });
});

describe('outcomeAgentNodeSublabel', () => {
  it('asks for an outcome before anything is configured', () => {
    expect(outcomeAgentNodeSublabel(base({ objective: '' }))).toBe('Describe the outcome');
  });

  it('summarises sources and required artefacts', () => {
    const label = outcomeAgentNodeSublabel(base({
      capabilitySummaries: [
        { capabilityId: 'a', name: 'MRI', sourceLabel: 'MRI', certification: 'read_ready', authority: 'inspect', risk: 'low', effect: 'read' },
        { capabilityId: 'b', name: 'Think', sourceLabel: 'Think', certification: 'read_ready', authority: 'inspect', risk: 'low', effect: 'read' },
      ],
    }));
    expect(label).toContain('2 sources');
    expect(label).toContain('3 artefacts');
  });

  it('does not count a prohibited capability as a readable source', () => {
    const label = outcomeAgentNodeSublabel(base({
      capabilitySummaries: [
        { capabilityId: 'a', name: 'MRI', sourceLabel: 'MRI', certification: 'read_ready', authority: 'prohibited', risk: 'low', effect: 'read' },
      ],
      deliverables: [],
    }));
    expect(label).toContain('0 sources');
  });
});
