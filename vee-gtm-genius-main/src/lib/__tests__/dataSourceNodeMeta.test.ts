import { describe, expect, it } from 'vitest';
import { getDataSourceNodeMeta } from '@/lib/dataSourceNodeMeta';

describe('getDataSourceNodeMeta', () => {
  it('supports the legacy queryConfig shape', () => {
    expect(getDataSourceNodeMeta({
      queryConfig: {
        object: 'repair_job',
        conditions: [{ field: 'status' }, { field: 'priority' }],
        lookback: '12 months',
      },
    })).toEqual({
      objectLabel: 'repair_job',
      conditionCount: 2,
      lookback: '12 months',
    });
  });

  it('supports MRI logical queries that use filters instead of conditions', () => {
    expect(getDataSourceNodeMeta({
      queryConfig: {
        primaryObject: 'repairs_reporting_corpus',
        primaryObjectLabel: 'Repairs reporting corpus',
        filters: [{ field: 'repair.reported_at' }],
      },
    })).toEqual({
      objectLabel: 'Repairs reporting corpus',
      conditionCount: 1,
      lookback: null,
    });
  });

  it('does not crash when queryConfig has no conditions or filters', () => {
    expect(getDataSourceNodeMeta({ queryConfig: { primaryObject: 'repair_job' } })).toEqual({
      objectLabel: 'repair_job',
      conditionCount: 0,
      lookback: null,
    });
  });

  it('falls back to the nested natural-language logical query', () => {
    expect(getDataSourceNodeMeta({
      naturalLanguageQueryConfig: {
        logicalQuery: {
          primaryObjectLabel: 'Repair appointments',
          filters: [],
        },
      },
    })).toEqual({
      objectLabel: 'Repair appointments',
      conditionCount: 0,
      lookback: null,
    });
  });

  it('returns null for an unconfigured node', () => {
    expect(getDataSourceNodeMeta({ label: 'MRI Housing' })).toBeNull();
  });
});
