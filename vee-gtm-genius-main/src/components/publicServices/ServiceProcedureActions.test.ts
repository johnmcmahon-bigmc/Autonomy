import { describe, expect, it } from 'vitest';
import { orderedServiceProcedures } from './ServiceProcedureActions';
import type { AutonomyServiceProcedureSummary } from '@/hooks/useAutonomyServices';

function procedure(patch: Partial<AutonomyServiceProcedureSummary>): AutonomyServiceProcedureSummary {
  return {
    id: 'procedure',
    name: 'Procedure',
    description: null,
    purpose: '',
    status: 'draft',
    is_primary: false,
    display_order: 0,
    canvas_node_count: 0,
    ...patch,
  };
}

describe('Service procedure actions', () => {
  it('places the primary procedure before other attached procedures', () => {
    const result = orderedServiceProcedures([
      procedure({ id: 'later', name: 'Later', display_order: 2 }),
      procedure({ id: 'primary', name: 'Primary', is_primary: true, display_order: 9 }),
      procedure({ id: 'first', name: 'First', display_order: 1 }),
    ]);

    expect(result.map((item) => item.id)).toEqual(['primary', 'first', 'later']);
  });

  it('does not invent a procedure when none is attached', () => {
    expect(orderedServiceProcedures([])).toEqual([]);
  });
});
