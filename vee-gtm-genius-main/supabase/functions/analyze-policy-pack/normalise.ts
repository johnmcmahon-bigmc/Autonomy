export interface AnalysisChunk {
  id: string;
  chunk_index: number;
  content: string | null;
  title?: string | null;
  uri?: string | null;
}

export interface ChunkReference {
  alias: string;
  chunk: AnalysisChunk;
}

export interface ChunkWindow {
  index: number;
  body: string;
  references: ChunkReference[];
}

export interface SourceDocumentMetadata {
  id: string;
  title: string;
  checksum?: string | null;
  version_label?: string | null;
  source_url?: string | null;
  authority_level?: number | null;
  binding_status?: string | null;
}

export interface NormalisedSourceRef {
  documentId: string;
  documentTitle: string;
  documentChecksum?: string | null;
  documentVersion?: string | null;
  chunkId: string;
  sourceRef: string;
  section: string;
  supportingText: string;
  sourceUrl?: string | null;
  authorityLevel?: number | null;
  bindingStatus?: string | null;
}

export interface NormalisedControl {
  statementType: string;
  statement: string;
  targetDecisions: string[];
  requiredFacts: string[];
  conditions: unknown[];
  result: Record<string, unknown>;
  severity: string;
  onViolation: string;
  sourceRefs: NormalisedSourceRef[];
  rationale: string;
  suggestedOwnerRole: string;
  confidence: number;
  confidenceRationale: string;
  targetDecisionInferred: boolean;
}

export type ControlRejectionReason = 'missing_statement' | 'missing_source_reference';

export type NormalisedControlResult =
  | { control: NormalisedControl; rejection: null }
  | { control: null; rejection: ControlRejectionReason };

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function stringValue(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function uniqueStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(
    value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean),
  ));
}

export function normaliseComparableText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[“”‘’'"`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildChunkWindows(
  chunks: AnalysisChunk[],
  documentOrdinal: number,
  options: { maxChars?: number; maxChunks?: number; maxWindows?: number } = {},
): ChunkWindow[] {
  const maxChars = options.maxChars ?? 24_000;
  const maxChunks = options.maxChunks ?? 14;
  const maxWindows = options.maxWindows ?? 4;
  const readable = chunks.filter((chunk) => String(chunk.content ?? '').trim().length > 0);
  const references = readable.map((chunk, index) => ({
    alias: `D${documentOrdinal}C${index + 1}`,
    chunk,
  }));

  const windows: ChunkWindow[] = [];
  let current: ChunkReference[] = [];
  let currentLength = 0;

  const flush = () => {
    if (!current.length || windows.length >= maxWindows) return;
    windows.push({
      index: windows.length + 1,
      references: current,
      body: current.map(({ alias, chunk }) =>
        `[source_ref:${alias}; chunk_index:${chunk.chunk_index}]\n${String(chunk.content ?? '').trim()}`
      ).join('\n\n'),
    });
    current = [];
    currentLength = 0;
  };

  for (const reference of references) {
    if (windows.length >= maxWindows) break;
    const chunkContent = String(reference.chunk.content ?? '').trim().slice(0, 6000);
    const renderedLength = reference.alias.length + chunkContent.length + 50;
    if (current.length > 0 && (current.length >= maxChunks || currentLength + renderedLength > maxChars)) {
      flush();
    }
    if (windows.length >= maxWindows) break;
    current.push({ ...reference, chunk: { ...reference.chunk, content: chunkContent } });
    currentLength += renderedLength;
  }
  flush();
  return windows;
}

function refToken(raw: unknown): string {
  if (typeof raw === 'string') return raw.trim();
  const ref = objectValue(raw);
  return stringValue(ref.sourceRef ?? ref.source_ref ?? ref.chunkRef ?? ref.chunk_ref ?? ref.chunkId ?? ref.chunk_id ?? ref.ref, 300);
}

function supportingText(raw: unknown): string {
  const ref = objectValue(raw);
  return stringValue(ref.supportingText ?? ref.supporting_text ?? ref.quote ?? ref.passage, 500);
}

function findReferenceByPassage(raw: unknown, references: ChunkReference[]): ChunkReference | null {
  const support = normaliseComparableText(supportingText(raw));
  if (support.length < 18) return null;
  const anchor = support.slice(0, Math.min(140, support.length));
  return references.find(({ chunk }) => {
    const content = normaliseComparableText(chunk.content);
    return content.includes(support) || content.includes(anchor);
  }) ?? null;
}

export function resolveSourceReferences(
  rawRefs: unknown,
  references: ChunkReference[],
  document: SourceDocumentMetadata,
): NormalisedSourceRef[] {
  const refs = Array.isArray(rawRefs) ? rawRefs : [];
  const byToken = new Map<string, ChunkReference>();
  for (const reference of references) {
    byToken.set(reference.alias.toLowerCase(), reference);
    byToken.set(String(reference.chunk.id).toLowerCase(), reference);
  }

  const resolved: NormalisedSourceRef[] = [];
  for (const raw of refs) {
    const token = refToken(raw).replace(/^\[|\]$/g, '').trim().toLowerCase();
    const matched = byToken.get(token) ?? findReferenceByPassage(raw, references);
    if (!matched) continue;
    const ref = objectValue(raw);
    const support = supportingText(raw);
    resolved.push({
      documentId: document.id,
      documentTitle: document.title,
      documentChecksum: document.checksum,
      documentVersion: document.version_label,
      chunkId: String(matched.chunk.id),
      sourceRef: matched.alias,
      section: stringValue(ref.section ?? matched.chunk.title, 300),
      supportingText: support,
      sourceUrl: document.source_url,
      authorityLevel: document.authority_level,
      bindingStatus: document.binding_status,
    });
  }

  const seen = new Set<string>();
  return resolved.filter((ref) => {
    const key = `${ref.chunkId}|${normaliseComparableText(ref.supportingText)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function inferTargetDecision(statement: string, result: Record<string, unknown>): string {
  const explicit = stringValue(result.decisionKey ?? result.decision_key ?? result.targetDecision ?? result.target_decision, 200);
  if (explicit) return explicit;
  const lower = statement.toLowerCase();
  if (/identit|verif|authentication|assurance/.test(lower)) return 'identity.assurance';
  if (/communicat|confirm|notify|written summary|keep .* updated|resident update/.test(lower)) return 'communication.issue';
  if (/investigat|inspect|survey|assessment/.test(lower)) return 'investigation.route';
  if (/accommodation|decant|move .* safe|alternative home/.test(lower)) return 'accommodation.route';
  if (/repair|remedial|safety work|preventative work|make .* safe|complete .* work/.test(lower)) return 'service.action';
  return 'service.route';
}

export function normaliseControl(
  raw: unknown,
  resolvedRefs: NormalisedSourceRef[],
  defaults: {
    statementTypes: Set<string>;
    severities: Set<string>;
    violations: Set<string>;
    ownerRole: string;
  },
): NormalisedControlResult {
  const proposal = objectValue(raw);
  const statement = stringValue(proposal.statement, 2000);
  if (!statement) return { control: null, rejection: 'missing_statement' };
  if (!resolvedRefs.length) return { control: null, rejection: 'missing_source_reference' };

  const result = objectValue(proposal.result);
  let targetDecisions = uniqueStrings(proposal.targetDecisions ?? proposal.target_decisions);
  const targetDecisionInferred = targetDecisions.length === 0;
  if (targetDecisionInferred) targetDecisions = [inferTargetDecision(statement, result)];

  const rawConfidence = Number(proposal.confidence);
  let confidence = Number.isFinite(rawConfidence) ? Math.max(0, Math.min(1, rawConfidence)) : 0.5;
  if (targetDecisionInferred) confidence = Math.min(confidence, 0.69);
  const confidenceRationale = stringValue(proposal.confidenceRationale ?? proposal.confidence_rationale, 1000);
  const mappingNote = targetDecisionInferred
    ? ' The target decision was inferred as an authoring aid and should be reviewed before acceptance.'
    : '';

  return {
    control: {
      statementType: defaults.statementTypes.has(String(proposal.statementType ?? proposal.statement_type))
        ? String(proposal.statementType ?? proposal.statement_type)
        : 'requires_review',
      statement,
      targetDecisions,
      requiredFacts: uniqueStrings(proposal.requiredFacts ?? proposal.required_facts),
      conditions: Array.isArray(proposal.conditions) ? proposal.conditions : [],
      result,
      severity: defaults.severities.has(String(proposal.severity)) ? String(proposal.severity) : 'blocking',
      onViolation: defaults.violations.has(String(proposal.onViolation ?? proposal.on_violation))
        ? String(proposal.onViolation ?? proposal.on_violation)
        : 'human_review',
      sourceRefs: resolvedRefs,
      rationale: stringValue(proposal.rationale, 2000),
      suggestedOwnerRole: stringValue(proposal.suggestedOwnerRole ?? proposal.suggested_owner_role, 300) || defaults.ownerRole,
      confidence,
      confidenceRationale: `${confidenceRationale}${mappingNote}`.trim(),
      targetDecisionInferred,
    },
    rejection: null,
  };
}
