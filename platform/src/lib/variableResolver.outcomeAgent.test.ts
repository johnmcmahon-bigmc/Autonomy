import { describe, expect, it } from 'vitest';
import {
  buildOutcomeAgentTokensFromCanvas,
  getAvailableVariables,
  resolveVariables,
} from './variableResolver';

const outcomeAgent = {
  id: 'outcome-agent-1',
  type: 'outcomeAgentNode',
  data: {
    label: 'Investigate the complaint',
    deliverables: [
      { key: 'timeline', label: 'Complaint timeline', format: 'timeline', required: true },
      { key: 'determination', label: 'Complaint finding', format: 'determination', required: true },
      { key: 'stage_1_response', label: 'Draft Stage 1 response', format: 'markdown', required: true },
    ],
  },
};

describe('Outcome Agent downstream variables', () => {
  it('surfaces the agent outcome and every declared deliverable', () => {
    const variables = buildOutcomeAgentTokensFromCanvas([outcomeAgent]);
    const tokens = variables.map((item) => item.token);

    expect(tokens).toContain('{{outcome-agent-1.outcome.outcome}}');
    expect(tokens).toContain('{{outcome-agent-1.timeline}}');
    expect(tokens).toContain('{{outcome-agent-1.determination}}');
    expect(tokens).toContain('{{outcome-agent-1.stage_1_response.body}}');
    expect(tokens).toContain('{{outcome-agent-1.stage_1_response}}');
  });

  it('adds agent outputs to the shared Available Data variable set', () => {
    const variables = getAvailableVariables([], [outcomeAgent]);
    const response = variables.find((item) => item.token === '{{outcome-agent-1.stage_1_response.body}}');

    expect(response).toMatchObject({
      group: 'Agent Outputs',
      label: 'Investigate the complaint · Draft Stage 1 response',
      schemaType: 'text',
    });
  });

  it('uses the written body by default but keeps the full artefact available', () => {
    const variables = buildOutcomeAgentTokensFromCanvas([outcomeAgent]);
    const body = variables.find((item) => item.token === '{{outcome-agent-1.stage_1_response.body}}');
    const full = variables.find((item) => item.token === '{{outcome-agent-1.stage_1_response}}');

    expect(body?.label).toBe('Investigate the complaint · Draft Stage 1 response');
    expect(full?.label).toBe('Investigate the complaint · Draft Stage 1 response (full artefact)');
  });

  it('resolves the same node-id token shape emitted by the executor', () => {
    const context = {
      'outcome-agent-1': {
        stage_1_response: {
          title: 'Stage 1 complaint response',
          body: 'We have reviewed the complaint and the available evidence.',
        },
      },
    };

    expect(resolveVariables('Draft: {{outcome-agent-1.stage_1_response.body}}', context))
      .toBe('Draft: We have reviewed the complaint and the available evidence.');
  });
});
