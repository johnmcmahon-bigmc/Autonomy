import {
  buildChunkWindows,
  inferTargetDecision,
  normaliseControl,
  resolveSourceReferences,
  type AnalysisChunk,
} from './normalise.ts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const document = {
  id: 'doc-1',
  title: 'Camden Damp and Mould Policy',
  checksum: 'abc',
  version_label: '2024',
  source_url: 'https://example.test/policy',
  authority_level: 70,
  binding_status: 'binding',
};

const chunks: AnalysisChunk[] = [
  {
    id: 'chunk-uuid-1',
    chunk_index: 0,
    title: 'Responding to a report',
    content: 'Emergency action within 24 hours will make safe where there is risk to life or property.',
  },
  {
    id: 'chunk-uuid-2',
    chunk_index: 1,
    title: 'Communications',
    content: 'The resident will be informed of the next steps and estimated timelines.',
  },
];

Deno.test('uses short stable aliases instead of requiring the model to repeat database UUIDs', () => {
  const windows = buildChunkWindows(chunks, 1);
  assert(windows.length === 1, 'expected one window');
  assert(windows[0].body.includes('source_ref:D1C1'), 'first alias missing');
  const refs = resolveSourceReferences(
    [{ sourceRef: 'D1C1', supportingText: 'Emergency action within 24 hours will make safe' }],
    windows[0].references,
    document,
  );
  assert(refs.length === 1, 'alias reference did not resolve');
  assert(refs[0].chunkId === 'chunk-uuid-1', 'alias did not map back to the real chunk ID');
});

Deno.test('recovers a source reference from a verified supporting passage', () => {
  const windows = buildChunkWindows(chunks, 1);
  const refs = resolveSourceReferences(
    [{ chunkId: 'slightly-wrong-id', supportingText: 'The resident will be informed of the next steps and estimated timelines.' }],
    windows[0].references,
    document,
  );
  assert(refs.length === 1, 'supporting passage did not recover the reference');
  assert(refs[0].chunkId === 'chunk-uuid-2', 'supporting passage mapped to the wrong chunk');
});

Deno.test('retains a source-supported control when target decisions are omitted', () => {
  const windows = buildChunkWindows(chunks, 1);
  const refs = resolveSourceReferences(
    [{ sourceRef: 'D1C1', supportingText: 'Emergency action within 24 hours will make safe' }],
    windows[0].references,
    document,
  );
  const result = normaliseControl({
    statementType: 'must',
    statement: 'The service must make an emergency hazard safe within 24 hours.',
    severity: 'critical',
    onViolation: 'halt',
    sourceRefs: [{ sourceRef: 'D1C1' }],
    confidence: 0.95,
  }, refs, {
    statementTypes: new Set(['must', 'must_not', 'requires_review']),
    severities: new Set(['advisory', 'blocking', 'critical']),
    violations: new Set(['halt', 'human_review', 'redact_and_continue']),
    ownerRole: 'Service owner',
  });
  assert(result.control, 'control was incorrectly discarded');
  assert(result.control.targetDecisions[0] === 'service.action', 'fallback target decision was not inferred');
  assert(result.control.confidence < 0.8, 'inferred mapping should not be bulk-recommended');
  assert(result.control.targetDecisionInferred, 'inferred mapping flag missing');
});

Deno.test('target decision inference remains domain-neutral', () => {
  assert(inferTargetDecision('The customer must be verified before continuing.', {}) === 'identity.assurance', 'identity mapping failed');
  assert(inferTargetDecision('The resident must receive a written summary.', {}) === 'communication.issue', 'communication mapping failed');
  assert(inferTargetDecision('The service must arrange suitable alternative accommodation.', {}) === 'accommodation.route', 'accommodation mapping failed');
});
