import { describe, expect, it } from 'vitest';
import { buildProposedTransaction, discoverProposeOnlySystemUpdateCapabilities } from './systemUpdateCapabilityDiscovery';

describe('propose-only System Update capabilities', () => {
  it('discovers only System Update nodes and never marks them executable', () => {
    const capabilities = discoverProposeOnlySystemUpdateCapabilities([
      { id: 'read', type: 'dataSourceNode', data: { label: 'MRI Housing' } },
      { id: 'create-repair', type: 'systemUpdateNode', data: { label: 'Create repair', channel: 'mri_housing', logicalAction: 'create', primaryObject: 'job_order', dryRunSupported: true, idempotent: true } },
    ]);

    expect(capabilities).toHaveLength(1);
    expect(capabilities[0]).toMatchObject({ effect: 'write', defaultAuthority: 'propose', certification: 'declared', dryRunRequired: true, proposalOnly: true });
  });

  it('builds a preview that always requires approval and cannot execute', () => {
    const capability = discoverProposeOnlySystemUpdateCapabilities([
      { id: 'note', type: 'systemUpdateNode', data: { label: 'Append case note', channel: 'mri_housing', logicalAction: 'append', primaryObject: 'note', dryRunSupported: true, idempotent: true } },
    ])[0];

    const transaction = buildProposedTransaction(capability, { caseReference: 'CASE-1', note: 'Resident contacted.' });
    expect(transaction).toMatchObject({ valid: true, requiredApproval: true, executable: false, providerId: 'mri_housing' });
  });

  it('warns where the underlying operation is not safely executable', () => {
    const capability = discoverProposeOnlySystemUpdateCapabilities([
      { id: 'unsafe', type: 'systemUpdateNode', data: { label: 'Update record', channel: 'legacy', logicalAction: 'update', primaryObject: 'case' } },
    ])[0];
    const transaction = buildProposedTransaction(capability, { id: '1' });
    expect(transaction.warnings).toHaveLength(2);
  });
});