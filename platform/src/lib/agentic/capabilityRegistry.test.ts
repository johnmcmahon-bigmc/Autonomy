import { describe, expect, it } from 'vitest';
import {
  connectorActionToDraftCapability,
  connectorToDraftCapabilities,
  isAutonomousCertificationCandidate,
  type ConnectorLike,
} from './capabilityRegistry';

const connector: ConnectorLike = {
  id: 'mri_housing',
  name: 'MRI Housing',
  dataSensitivity: 'personal',
  dryRunSupported: true,
  rateLimit: 'Customer API profile',
  errorHandling: 'Retry transient failures, then escalate',
  auditBehaviour: 'Every read and write is recorded.',
  actions: [
    { name: 'ReadJob', write: false },
    { name: 'AppendNote', write: true, dryRunRequired: true, idempotent: true },
  ],
};

describe('connector capability mapping', () => {
  it('creates declared, inspect-only read capabilities by default', () => {
    const capability = connectorActionToDraftCapability(connector, connector.actions[0]);

    expect(capability.capabilityKey).toBe('mri_housing.read_job');
    expect(capability.effect).toBe('read');
    expect(capability.defaultAuthority).toBe('inspect');
    expect(capability.certification).toBe('declared');
    expect(capability.provider).toEqual({ type: 'connector', id: 'mri_housing' });
  });

  it('never auto-certifies write capabilities', () => {
    const capability = connectorActionToDraftCapability(connector, connector.actions[1]);

    expect(capability.effect).toBe('write');
    expect(capability.defaultAuthority).toBe('propose');
    expect(capability.certification).toBe('declared');
    expect(capability.approvalDefaults).toMatchObject({ approvalRequiredForPerform: true });
  });

  it('maps every connector action', () => {
    expect(connectorToDraftCapabilities(connector)).toHaveLength(2);
  });
});

describe('autonomous certification candidate check', () => {
  it('allows a bounded idempotent medium-risk write candidate', () => {
    const capability = connectorActionToDraftCapability(connector, connector.actions[1]);
    expect(isAutonomousCertificationCandidate(capability)).toBe(true);
  });

  it('rejects high-risk and non-idempotent write candidates', () => {
    const highRisk = connectorActionToDraftCapability(connector, {
      name: 'CloseCase',
      write: true,
      risk: 'high',
      idempotent: true,
    });
    const nonIdempotent = connectorActionToDraftCapability(connector, {
      name: 'CreatePayment',
      write: true,
      risk: 'medium',
      idempotent: false,
    });

    expect(isAutonomousCertificationCandidate(highRisk)).toBe(false);
    expect(isAutonomousCertificationCandidate(nonIdempotent)).toBe(false);
  });
});