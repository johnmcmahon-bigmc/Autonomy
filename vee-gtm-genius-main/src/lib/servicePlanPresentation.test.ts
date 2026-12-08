import { describe, expect, it } from 'vitest';
import {
  formatRecommendation,
  friendlyConnectorName,
  presentServicePlanItem,
} from './servicePlanPresentation';

describe('service plan presentation', () => {
  it('turns connector identifiers into business names', () => {
    expect(friendlyConnectorName({ connector: 'mri_housing' })).toBe('MRI Housing');
    expect(friendlyConnectorName({ connector_id: 'govuk_notify' })).toBe('GOV.UK Notify');
    expect(friendlyConnectorName({ systemId: 'autonomy_cases' })).toBe('Autonomy');
  });

  it('presents system operations without exposing capability keys', () => {
    const item = presentServicePlanItem('systemUses', {
      connector: 'mri_housing',
      operations: [
        { purpose: 'Create the damp and mould repair.', capability: 'mri.repair.create' },
        { purpose: 'Attach the resident photographs.', capability: 'mri.repair.evidence.attach' },
      ],
    }, 0);

    expect(item.title).toBe('MRI Housing');
    expect(item.details).toEqual([
      'Create the damp and mould repair.',
      'Attach the resident photographs.',
    ]);
    expect(item.details.join(' ')).not.toContain('mri.repair');
  });

  it('converts the full MRI plan shape into plain-English operations while retaining technical provenance behind disclosure', () => {
    const item = presentServicePlanItem('systemUses', {
      systemId: '5230e6ff-3b2f-46c7-aaaa-d4d455e81ab0',
      connector: 'mri_housing',
      operations: [
        { purpose: 'Log the initial damp and mould report as a repair job.', capability: 'mri.repair.create' },
        { purpose: 'Attach resident-uploaded photos of the hazard to the job record.', capability: 'mri.repair.evidence.attach' },
        { purpose: 'Find available slots for the initial investigation or subsequent repair.', capability: 'mri.appointments.search' },
        { purpose: 'Secure the selected appointment slot in the system.', capability: 'mri.appointment.book' },
        { purpose: 'Add triage notes, vulnerability flags, and investigation summaries to the job.', capability: 'mri.repair.note.add' },
        { purpose: 'Retrieve active repair jobs to prevent duplicate reporting for the same property.', capability: 'mri.repairs.search' },
      ],
    }, 0);

    expect(item.title).toBe('MRI Housing');
    expect(item.details).toHaveLength(6);
    expect(item.details[0]).toBe('Log the initial damp and mould report as a repair job.');
    const primarySurface = JSON.stringify({
      title: item.title,
      description: item.description,
      details: item.details,
    });
    expect(primarySurface).not.toContain('mri.repair.create');
    expect(primarySurface).not.toContain('5230e6ff');
    expect(JSON.stringify(item.technical)).toContain('mri.repair.create');
    expect(JSON.stringify(item.technical)).toContain('5230e6ff');
  });

  it('separates the condition and reason for human review', () => {
    const item = presentServicePlanItem('humanReviewConditions', {
      condition: 'Severe health vulnerability reported',
      reason: 'A member of staff must consider emergency triage or temporary accommodation.',
    }, 0);

    expect(item.title).toBe('Severe health vulnerability reported');
    expect(item.description).toContain('temporary accommodation');
  });

  it('does not render empty recommendation objects as braces', () => {
    expect(formatRecommendation({})).toBe('');
    expect(formatRecommendation({ summary: 'Adopt a 10 working-day target.' }))
      .toBe('Adopt a 10 working-day target.');
  });
});
