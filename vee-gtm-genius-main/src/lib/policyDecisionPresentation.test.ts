import { describe, expect, it } from 'vitest';
import {
  defaultPolicyOutcomeLabels,
  humanisePolicyDecisionKey,
  policyDecisionPresentation,
} from './policyDecisionPresentation';

describe('policy decision presentation', () => {
  it('uses explicit business metadata when the decision model provides it', () => {
    const presentation = policyDecisionPresentation('investigation.route', [{
      key: 'investigation.route',
      label: 'Choose the investigation route',
      question: 'Which investigation route applies to this report?',
      description: 'Routes the report after the required facts are available.',
      outcomes: [{ key: 'standard', label: 'Standard investigation' }, 'needs_review'],
    }]);

    expect(presentation.label).toBe('Choose the investigation route');
    expect(presentation.question).toBe('Which investigation route applies to this report?');
    expect(presentation.outcomes).toEqual([
      { key: 'standard', label: 'Standard investigation' },
      { key: 'needs_review', label: 'Needs Review' },
    ]);
  });

  it('humanises technical keys without showing the full namespace as the primary label', () => {
    expect(humanisePolicyDecisionKey('communication.issue')).toBe('Issue');
    expect(policyDecisionPresentation('hazard.route').label).toBe('Route');
  });

  it('keeps runtime handles compatible while labelling their business outcome', () => {
    expect(defaultPolicyOutcomeLabels()).toEqual({ allow: 'Continue', deny: 'Needs review' });
  });
});
