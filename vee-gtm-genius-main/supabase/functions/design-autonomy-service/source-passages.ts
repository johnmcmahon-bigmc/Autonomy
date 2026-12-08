export interface SourceChunk {
  id: string;
  chunk_index: number;
  content: string | null;
  title?: string | null;
  uri?: string | null;
}

export interface SelectedSourcePassage {
  chunkId: string;
  chunkIndex: number;
  segmentIndex: number;
  title?: string | null;
  uri?: string | null;
  text: string;
  score: number;
}

const DEFAULT_SEGMENT_CHARS = 3200;
const DEFAULT_OVERLAP_CHARS = 320;
const DEFAULT_MAX_PASSAGES = 10;
const DEFAULT_MAX_SOURCE_CHARS = 30_000;

const STOP_WORDS = new Set([
  'about', 'after', 'again', 'against', 'also', 'and', 'are', 'been', 'before', 'being', 'between',
  'can', 'could', 'does', 'for', 'from', 'have', 'into', 'its', 'may', 'more', 'must', 'not', 'only',
  'our', 'should', 'that', 'the', 'their', 'then', 'there', 'these', 'they', 'this', 'those', 'through',
  'under', 'use', 'using', 'was', 'were', 'what', 'when', 'where', 'which', 'who', 'will', 'with', 'would',
  'service', 'procedure', 'resident', 'autonomy',
]);

const GOVERNANCE_PATTERNS: Array<[RegExp, number]> = [
  [/\bwithin\s+\d+\s+(?:working\s+)?days?\b/i, 8],
  [/\b\d+\s+(?:working\s+)?days?\b/i, 5],
  [/\bdeadline|timescale|timeframe|acknowledg|response\b/i, 4],
  [/\bexclude|exclusion|eligible|eligibility|accept|refuse\b/i, 3],
  [/\bescalat|ombudsman|appeal|review\b/i, 3],
  [/\bevidence|record|document|correspondence\b/i, 2],
  [/\bnotify|notification|communicat|inform\b/i, 2],
  [/\bremed|put(?:ting)? things right|compensation|apolog/i, 3],
  [/\bvulnerab|risk|safeguard|reasonable adjustment/i, 3],
  [/\bmust\b|\bshall\b|\brequired\b|\bprohibited\b/i, 2],
];

function normalise(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function keywords(value: string): string[] {
  const tokens = normalise(value).split(' ').filter((token) => token.length >= 4 && !STOP_WORDS.has(token));
  return Array.from(new Set(tokens)).slice(0, 120);
}

function boundaryBefore(text: string, target: number, floor: number): number {
  const candidates = [
    text.lastIndexOf('\n\n', target),
    text.lastIndexOf('. ', target),
    text.lastIndexOf('; ', target),
    text.lastIndexOf('\n', target),
  ].filter((index) => index >= floor);
  return candidates.length ? Math.max(...candidates) + 1 : target;
}

export function splitOversizedChunk(
  chunk: SourceChunk,
  options: { segmentChars?: number; overlapChars?: number } = {},
): SelectedSourcePassage[] {
  const content = String(chunk.content ?? '').trim();
  if (!content) return [];
  const segmentChars = Math.max(1200, options.segmentChars ?? DEFAULT_SEGMENT_CHARS);
  const overlapChars = Math.min(Math.max(0, options.overlapChars ?? DEFAULT_OVERLAP_CHARS), Math.floor(segmentChars / 3));
  if (content.length <= segmentChars) {
    return [{ chunkId: chunk.id, chunkIndex: chunk.chunk_index, segmentIndex: 0, title: chunk.title, uri: chunk.uri, text: content, score: 0 }];
  }

  const passages: SelectedSourcePassage[] = [];
  let start = 0;
  let segmentIndex = 0;
  while (start < content.length) {
    const hardEnd = Math.min(content.length, start + segmentChars);
    const end = hardEnd < content.length ? boundaryBefore(content, hardEnd, start + Math.floor(segmentChars * 0.65)) : hardEnd;
    const text = content.slice(start, end).trim();
    if (text) passages.push({ chunkId: chunk.id, chunkIndex: chunk.chunk_index, segmentIndex, title: chunk.title, uri: chunk.uri, text, score: 0 });
    if (end >= content.length) break;
    const next = Math.max(start + 1, end - overlapChars);
    start = next;
    segmentIndex += 1;
  }
  return passages;
}

function passageScore(passage: SelectedSourcePassage, queryKeywords: string[]): number {
  const body = normalise(`${passage.title ?? ''} ${passage.text}`);
  let score = 0;
  for (const token of queryKeywords) {
    if (!body.includes(token)) continue;
    score += token.length >= 9 ? 3 : 2;
  }
  for (const [pattern, weight] of GOVERNANCE_PATTERNS) {
    if (pattern.test(passage.text)) score += weight;
  }
  return score;
}

export function buildRetrievalSeed(input: {
  service?: Record<string, unknown>;
  procedures?: Array<Record<string, unknown>>;
  instructions?: string;
}): string {
  const service = input.service ?? {};
  const procedures = input.procedures ?? [];
  return [
    service.name,
    service.outcome,
    service.description,
    service.audience,
    input.instructions,
    ...procedures.flatMap((procedure) => [procedure.name, procedure.description, procedure.purpose]),
    'governing duties deadlines timescales eligibility exclusions evidence communication escalation review completion remedy acknowledgement response',
  ].filter((value) => typeof value === 'string' && value.trim()).join(' ');
}

export function selectGovernedPassages(
  chunks: SourceChunk[],
  retrievalSeed: string,
  options: { maxPassages?: number; maxSourceChars?: number; segmentChars?: number; overlapChars?: number } = {},
): SelectedSourcePassage[] {
  const maxPassages = Math.max(1, options.maxPassages ?? DEFAULT_MAX_PASSAGES);
  const maxSourceChars = Math.max(3000, options.maxSourceChars ?? DEFAULT_MAX_SOURCE_CHARS);
  const queryKeywords = keywords(retrievalSeed);
  const all = chunks
    .flatMap((chunk) => splitOversizedChunk(chunk, options))
    .map((passage) => ({ ...passage, score: passageScore(passage, queryKeywords) }));
  if (!all.length) return [];

  // Preserve document framing while retrieving policy-rich passages from anywhere in the source.
  const selected = new Map<string, SelectedSourcePassage>();
  const add = (passage?: SelectedSourcePassage) => {
    if (!passage) return;
    selected.set(`${passage.chunkId}:${passage.segmentIndex}`, passage);
  };
  add(all[0]);

  const ranked = [...all].sort((a, b) => b.score - a.score || a.chunkIndex - b.chunkIndex || a.segmentIndex - b.segmentIndex);
  for (const passage of ranked) {
    if (selected.size >= maxPassages) break;
    add(passage);
  }

  let total = 0;
  const bounded = [...selected.values()]
    .sort((a, b) => a.chunkIndex - b.chunkIndex || a.segmentIndex - b.segmentIndex)
    .filter((passage) => {
      if (total >= maxSourceChars) return false;
      const remaining = maxSourceChars - total;
      if (remaining < 800) return false;
      if (passage.text.length > remaining) passage.text = passage.text.slice(0, remaining);
      total += passage.text.length;
      return true;
    });
  return bounded;
}
