import { describe, expect, it } from 'vitest';
import {
  applyArguments,
  boundSize,
  measure,
  parseArguments,
  prepareObservation,
  projectToSchema,
  redactForAudit,
  redactSecrets,
} from './agentObservation.ts';

describe('redaction split', () => {
  const record = {
    tenancy_ref: 'T-100',
    email: 'resident@example.com',
    api_key: 'sk-live-123',
    notes: { address: '1 High Street', damp_reported: true },
  };

  it('strips only credentials from what the model sees', () => {
    // The agent needs the resident's own case detail to draft a response; it
    // never needs a credential.
    const disclosed = redactSecrets(record) as Record<string, any>;
    expect(disclosed.api_key).toBe('[redacted]');
    expect(disclosed.email).toBe('resident@example.com');
    expect(disclosed.notes.address).toBe('1 High Street');
  });

  it('strips personal data from anything persisted to the shared ledger', () => {
    const auditable = redactForAudit(record) as Record<string, any>;
    expect(auditable.api_key).toBe('[redacted]');
    expect(auditable.email).toBe('[redacted]');
    expect(auditable.notes.address).toBe('[redacted]');
    // Non-personal operational fields still have to be auditable.
    expect(auditable.tenancy_ref).toBe('T-100');
    expect(auditable.notes.damp_reported).toBe(true);
  });
});

describe('parseArguments', () => {
  it('accepts narrowing arguments and clamps the row cap', () => {
    expect(parseArguments({ path: ' records ', fields: ['a', 'b'], limit: 5_000 }))
      .toEqual({ path: 'records', fields: ['a', 'b'], limit: 200 });
  });

  it('ignores malformed arguments rather than guessing', () => {
    expect(parseArguments({ path: 42, fields: 'a', limit: -1 })).toEqual({});
    expect(parseArguments(null)).toEqual({});
  });
});

describe('applyArguments', () => {
  const source = {
    records: [
      { id: 1, name: 'A', secretNote: 'x' },
      { id: 2, name: 'B', secretNote: 'y' },
      { id: 3, name: 'C', secretNote: 'z' },
    ],
  };

  it('honours path, limit and field selection, and records what it did', () => {
    const { value, applied } = applyArguments(source, { path: 'records', limit: 2, fields: ['id', 'name'] });
    expect(value).toEqual([{ id: 1, name: 'A' }, { id: 2, name: 'B' }]);
    expect(applied).toMatchObject({ path: 'records', limit: 2, truncatedFrom: 3, fields: ['id', 'name'] });
  });

  it('reports a path that does not exist instead of silently returning everything', () => {
    const { value, applied } = applyArguments(source, { path: 'missing.branch' });
    expect(value).toBe(source);
    expect(applied.path).toEqual({ requested: 'missing.branch', result: 'not_found' });
  });

  it('does not over-disclose when no requested field matches', () => {
    const { value } = applyArguments({ id: 1 }, { fields: ['nope'] });
    expect(value).toEqual({ _unmatched_fields: ['nope'] });
  });
});

describe('projectToSchema', () => {
  it('restricts an object to the declared properties', () => {
    const projected = projectToSchema(
      { keep: 1, drop: 2 },
      { type: 'object', properties: { keep: { type: 'number' } } },
    );
    expect(projected).toEqual({ keep: 1 });
  });

  it('passes the value through when the schema declares nothing', () => {
    expect(projectToSchema({ a: 1 }, { type: 'object', properties: {} })).toEqual({ a: 1 });
    expect(projectToSchema({ a: 1 }, undefined)).toEqual({ a: 1 });
  });
});

describe('boundSize', () => {
  it('truncates a long string and reports that it did', () => {
    const { value, truncated } = boundSize({ body: 'x'.repeat(5_000) });
    expect(truncated).toBe(true);
    expect(String((value as any).body)).toContain('truncated');
  });

  it('caps long arrays so one source cannot exhaust the context', () => {
    const { value } = boundSize(Array.from({ length: 100 }, (_, index) => index));
    expect((value as unknown[]).length).toBe(41);
    expect(String((value as unknown[])[40])).toContain('more omitted');
  });
});

describe('measure', () => {
  it('counts records and field names from a nested collection', () => {
    const metrics = measure({ records: [{ a: 1, b: 2 }, { a: 3, b: 4 }] }, 100, false);
    expect(metrics.recordCount).toBe(2);
    expect(metrics.fieldNames).toEqual(['a', 'b']);
  });

  it('treats a plain object as one record', () => {
    expect(measure({ a: 1 }, 10, false).recordCount).toBe(1);
  });
});

describe('prepareObservation', () => {
  it('produces a model view and a ledger view from one source', () => {
    const prepared = prepareObservation({
      raw: { records: [{ tenancy_ref: 'T-1', email: 'a@b.com', token: 'secret' }] },
      args: { path: 'records' },
      outputSchema: { type: 'object', properties: { tenancy_ref: {}, email: {} } },
      sourceLabel: 'MRI Housing',
    });

    // Model view keeps the case detail, loses the credential.
    expect(prepared.disclosed).toEqual([{ tenancy_ref: 'T-1', email: 'a@b.com' }]);
    // Ledger view loses the personal data too.
    expect(prepared.auditable).toEqual([{ tenancy_ref: 'T-1', email: '[redacted]' }]);
    expect(prepared.summary).toContain('MRI Housing');
    expect(prepared.summary).toContain('1 record');
    expect(prepared.applied).toMatchObject({ path: 'records' });
  });
});
