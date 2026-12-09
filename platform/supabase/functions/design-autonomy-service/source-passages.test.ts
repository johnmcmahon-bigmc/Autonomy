import { assert, assertEquals } from 'https://deno.land/std@0.190.0/testing/asserts.ts';
import { buildRetrievalSeed, selectGovernedPassages } from './source-passages.ts';

Deno.test('Service Architect can retrieve governing provisions beyond the first 3000 characters of one source chunk', () => {
  const padding = Array.from({ length: 180 }, (_, index) => `Background introduction paragraph ${index + 1}. This describes complaints culture and general context.`).join('\n\n');
  const lateProvision = [
    '6.2 Complaints must be acknowledged, defined and logged at stage 1 within 5 working days of the complaint being received.',
    '6.3 Landlords must issue a full response to stage 1 complaints within 10 working days of the complaint being acknowledged.',
    '6.14 Landlords must issue a final response to stage 2 within 20 working days of the complaint being acknowledged.',
  ].join('\n\n');
  const content = `${padding}\n\n${lateProvision}`;
  assert(content.indexOf('10 working days') > 3000);

  const seed = buildRetrievalSeed({
    service: { name: 'Housing Complaints', outcome: 'Capture, classify, analyse and respond to complainants autonomously.' },
    procedures: [{ name: 'Housing Complaint Automation', purpose: 'Acknowledge, investigate and respond to a complaint.' }],
  });
  const passages = selectGovernedPassages([
    { id: 'chunk-1', chunk_index: 0, title: 'Complaint Handling Code', content },
  ], seed);

  assert(passages.length > 1);
  assert(passages.some((passage) => passage.text.includes('within 10 working days')));
  assert(passages.some((passage) => passage.text.includes('within 20 working days')));
  assertEquals(passages[0].chunkIndex, 0);
});

Deno.test('Service Architect passage selection remains bounded and ordered', () => {
  const chunks = Array.from({ length: 20 }, (_, index) => ({
    id: `chunk-${index}`,
    chunk_index: index,
    title: 'Policy',
    content: `Section ${index}. The landlord must respond within ${index + 1} working days. ${'Evidence and escalation. '.repeat(120)}`,
  }));
  const passages = selectGovernedPassages(chunks, 'response deadline evidence escalation', { maxPassages: 6, maxSourceChars: 9000 });
  assert(passages.length <= 6);
  assert(passages.reduce((sum, passage) => sum + passage.text.length, 0) <= 9000);
  for (let index = 1; index < passages.length; index += 1) {
    const previous = passages[index - 1];
    const current = passages[index];
    assert(previous.chunkIndex < current.chunkIndex || (previous.chunkIndex === current.chunkIndex && previous.segmentIndex <= current.segmentIndex));
  }
});
