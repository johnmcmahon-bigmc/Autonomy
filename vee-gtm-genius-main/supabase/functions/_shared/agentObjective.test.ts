import { describe, expect, it } from 'vitest';
import { resolveObjective } from './agentObjective.ts';

const context = {
  'submission-1': { complaint_text: 'Damp in the bedroom since March', reference: 'CMP-4417' },
  upstream: {
    'think-1': { category: 'damp_and_mould', severity: 'high' },
  },
  procedure_input: { case_id: 'CASE-77' },
};

describe('resolveObjective', () => {
  it('resolves a bare node path', () => {
    const { text, unresolved } = resolveObjective('Investigate {{submission-1.reference}}.', context);
    expect(text).toBe('Investigate CMP-4417.');
    expect(unresolved).toEqual([]);
  });

  it('resolves a node the executor forwarded under upstream', () => {
    // Designers write the bare node id; the executor namespaces it.
    const { text } = resolveObjective('Category is {{think-1.category}}.', context);
    expect(text).toBe('Category is damp_and_mould.');
  });

  it('resolves procedure inputs', () => {
    const { text } = resolveObjective('Case {{case_id}}.', context);
    expect(text).toBe('Case CASE-77.');
  });

  it('serialises an object reference rather than printing [object Object]', () => {
    const { text } = resolveObjective('Context: {{think-1}}', context);
    expect(text).toContain('"category":"damp_and_mould"');
  });

  it('leaves an unknown token literal and reports it', () => {
    const { text, unresolved } = resolveObjective('Look at {{nope.field}} please.', context);
    expect(text).toBe('Look at {{nope.field}} please.');
    expect(unresolved).toEqual(['{{nope.field}}']);
  });

  it('handles an objective with no tokens at all', () => {
    const { text, unresolved } = resolveObjective('Investigate the complaint.', context);
    expect(text).toBe('Investigate the complaint.');
    expect(unresolved).toEqual([]);
  });

  it('treats a null upstream value as unresolved rather than printing "null"', () => {
    const { text, unresolved } = resolveObjective('Ref {{a.b}}', { a: { b: null } });
    expect(text).toBe('Ref {{a.b}}');
    expect(unresolved).toEqual(['{{a.b}}']);
  });
});
